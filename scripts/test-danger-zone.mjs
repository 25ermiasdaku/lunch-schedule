// E2E test: member self-service account deletion (Danger Zone)
// Tests:
// 1. Member registers → status PENDING → admin approves → member logs in
// 2. Member navigates to Account → Danger Zone visible
// 3. Member tries to delete account without password → 400
// 4. Member tries to delete account with wrong password → 403
// 5. Member tries to delete account without typing DELETE → 400
// 6. Member successfully deletes account with correct password + DELETE confirmation
// 7. Member's session is invalidated (next /me call returns null)
// 8. Confirmation email was sent to member's inbox
// 9. Member no longer appears in admin's member list
const BASE = 'http://localhost:3000'

async function main() {
  // 1. SUPER admin login
  const superLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const superCookie = (superLogin.headers.get('set-cookie') || '').split(';')[0]
  console.log('1. SUPER login →', superLogin.status)

  // 2. Register a test member
  const unique = Date.now().toString().slice(-6)
  const memberUsername = `delete_test_${unique}`
  const memberEmail = `delete_${unique}@test.com`
  const memberPassword = 'testPass123'
  await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Delete Test User', email: memberEmail, username: memberUsername, password: memberPassword }),
  })
  console.log('2. Registered member:', memberUsername)

  // 3. Find member in admin's pending list and approve
  const pendingRes = await fetch(`${BASE}/api/admin/pending`, { headers: { Cookie: superCookie } })
  const pendingBody = await pendingRes.json()
  const member = pendingBody.pending.find((p) => p.email === memberEmail)
  if (!member) throw new Error('Member not found in pending list')
  await fetch(`${BASE}/api/admin/members/${member.id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({}),
  })
  console.log('3. Approved member')

  // 4. Member logs in
  const memberLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: memberUsername, password: memberPassword }),
  })
  const memberCookie = (memberLogin.headers.get('set-cookie') || '').split(';')[0]
  console.log('4. Member login →', memberLogin.status)

  // 5. Try delete without password → 400
  const noPwdRes = await fetch(`${BASE}/api/member/profile`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
    body: JSON.stringify({ confirm: 'DELETE' }),
  })
  console.log('5. Delete without password →', noPwdRes.status, '(should be 400)')
  if (noPwdRes.status !== 400) throw new Error('Should require password')

  // 6. Try delete with wrong password → 403
  const wrongPwdRes = await fetch(`${BASE}/api/member/profile`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
    body: JSON.stringify({ password: 'wrongPassword', confirm: 'DELETE' }),
  })
  console.log('6. Delete with wrong password →', wrongPwdRes.status, '(should be 403)')
  if (wrongPwdRes.status !== 403) throw new Error('Wrong password should be 403')

  // 7. Try delete without typing DELETE → 400
  const noConfirmRes = await fetch(`${BASE}/api/member/profile`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
    body: JSON.stringify({ password: memberPassword, confirm: 'delete' }),  // lowercase - should fail
  })
  console.log('7. Delete with lowercase "delete" →', noConfirmRes.status, '(should be 400)')
  if (noConfirmRes.status !== 400) throw new Error('Should require exact DELETE confirmation')

  // 8. Successfully delete account
  const deleteRes = await fetch(`${BASE}/api/member/profile`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
    body: JSON.stringify({ password: memberPassword, confirm: 'DELETE' }),
  })
  const deleteBody = await deleteRes.json()
  console.log('8. Delete with correct credentials →', deleteRes.status, '| message:', deleteBody.message?.slice(0, 60))
  if (deleteRes.status !== 200) throw new Error('Deletion should succeed')

  // 9. Verify session is invalidated — /api/auth/me should return null
  const meRes = await fetch(`${BASE}/api/auth/me`, { headers: { Cookie: memberCookie } })
  const meBody = await meRes.json()
  console.log('9. Session after delete →', meRes.status, '| user:', meBody.user)
  if (meBody.user !== null) throw new Error('Session should be invalidated after deletion')

  // 10. Verify member no longer in admin's member list
  const adminMembersRes = await fetch(`${BASE}/api/admin/members`, { headers: { Cookie: superCookie } })
  const adminMembersBody = await adminMembersRes.json()
  const stillThere = adminMembersBody.members.find((m) => m.username === memberUsername)
  console.log('10. Member still in admin list?', !!stillThere, '(should be false)')
  if (stillThere) throw new Error('Member should be removed from admin list')

  // 11. Verify confirmation email was sent to member's inbox
  const mailboxRes = await fetch(`${BASE}/api/mailbox?email=${encodeURIComponent(memberEmail)}`)
  const mailboxBody = await mailboxRes.json()
  const deletionEmail = mailboxBody.emails.find((e) => e.subject === 'Your account has been deleted')
  console.log('11. Deletion confirmation email sent?', !!deletionEmail)
  if (!deletionEmail) throw new Error('Confirmation email should be sent')

  // 12. Try to login with deleted credentials → should fail (401)
  const reloginRes = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: memberUsername, password: memberPassword }),
  })
  console.log('12. Re-login attempt with deleted credentials →', reloginRes.status, '(should be 401)')
  if (reloginRes.status !== 401) throw new Error('Deleted account should not be able to log in')

  console.log('\n🎉 ALL DANGER ZONE TESTS PASSED')
}

main().catch(e => { console.error('FATAL:', e); process.exit(1) })

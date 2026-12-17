#!/usr/bin/env node
// End-to-end test: register (PENDING) → admin approves → member can log in
// Also tests: admin can change status to Suspended / Inactive / back to Active

const BASE = 'http://localhost:3000'

async function main() {
  // 1. Admin login → get session cookie
  const adminLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const adminCookie = (adminLogin.headers.get('set-cookie') || '').split(';')[0]
  console.log('1. Admin login →', adminLogin.status)

  // 2. Member self-registration → status should be PENDING
  const unique = Date.now().toString().slice(-6)
  const username = `pending_user_${unique}`
  const email = `pending_${unique}@test.com`
  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Pending Test User',
      email,
      username,
      password: 'testpass123',
      phone: '+1-555-9999',
    }),
  })
  const regBody = await reg.json()
  console.log('2. Register →', reg.status, '| message:', regBody.message?.slice(0, 80) + '...')

  // 3. Try login as the pending member → should be BLOCKED with 403
  const blockedLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'testpass123' }),
  })
  const blockedBody = await blockedLogin.json()
  console.log('3. Login as pending →', blockedLogin.status, '| error:', blockedBody.error)
  if (blockedLogin.status !== 403) {
    console.error('   ❌ FAIL: pending member should not be able to log in')
    process.exit(1)
  }

  // 4. Admin lists pending → should include our new member
  const pendingList = await fetch(`${BASE}/api/admin/pending`, {
    headers: { Cookie: adminCookie },
  })
  const pendingBody = await pendingList.json()
  const found = pendingBody.pending.find((p) => p.email === email)
  console.log('4. Admin pending list →', pendingList.status, '| count:', pendingBody.pending.length, '| found new:', !!found)
  if (!found) {
    console.error('   ❌ FAIL: new pending member not found in admin pending list')
    process.exit(1)
  }

  // 5. Admin approves the member → status becomes APPROVED, credentials preserved
  const approve = await fetch(`${BASE}/api/admin/members/${found.id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({}),
  })
  const approveBody = await approve.json()
  console.log('5. Approve →', approve.status, '| message:', approveBody.message?.slice(0, 80) + '...')
  if (approve.status !== 200) {
    console.error('   ❌ FAIL: approval failed')
    process.exit(1)
  }

  // 6. Try login as the now-approved member → should SUCCEED with 200
  const okLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'testpass123' }),
  })
  const okBody = await okLogin.json()
  console.log('6. Login after approval →', okLogin.status, '| role:', okBody.role)
  if (okLogin.status !== 200 || okBody.role !== 'member') {
    console.error('   ❌ FAIL: approved member should be able to log in as member')
    process.exit(1)
  }

  // 7. Admin lists all members → our member should have status APPROVED
  const listMembers = await fetch(`${BASE}/api/admin/members`, {
    headers: { Cookie: adminCookie },
  })
  const listBody = await listMembers.json()
  const mem = listBody.members.find((m) => m.id === found.id)
  console.log('7. Member status in admin list →', mem?.status, '| approvedAt set:', !!mem?.approvedAt)
  if (mem?.status !== 'APPROVED' || !mem?.approvedAt) {
    console.error('   ❌ FAIL: approvedAt not set or status not APPROVED')
    process.exit(1)
  }

  // 8. Admin sets status to SUSPENDED → member login should now be BLOCKED
  await fetch(`${BASE}/api/admin/members/${found.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'SUSPENDED' }),
  })
  const suspendedLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'testpass123' }),
  })
  const suspendedBody = await suspendedLogin.json()
  console.log('8. After SUSPEND → login status:', suspendedLogin.status, '| error:', suspendedBody.error)
  if (suspendedLogin.status !== 403) {
    console.error('   ❌ FAIL: suspended member should be blocked')
    process.exit(1)
  }

  // 9. Admin sets status to REJECTED (Inactive) → member login still BLOCKED
  await fetch(`${BASE}/api/admin/members/${found.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'REJECTED' }),
  })
  const rejectedLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'testpass123' }),
  })
  const rejectedBody = await rejectedLogin.json()
  console.log('9. After REJECT → login status:', rejectedLogin.status, '| error:', rejectedBody.error)
  if (rejectedLogin.status !== 403) {
    console.error('   ❌ FAIL: rejected member should be blocked')
    process.exit(1)
  }

  // 10. Admin reactivates (back to APPROVED) → member can login AGAIN with original credentials
  await fetch(`${BASE}/api/admin/members/${found.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'APPROVED' }),
  })
  const reactivateLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: 'testpass123' }),
  })
  const reactivateBody = await reactivateLogin.json()
  console.log('10. After reactivate → login status:', reactivateLogin.status, '| role:', reactivateBody.role)
  if (reactivateLogin.status !== 200 || reactivateBody.role !== 'member') {
    console.error('    ❌ FAIL: reactivated member should be able to log in with original credentials')
    process.exit(1)
  }
  console.log('    ✅ Original password still works after reactivation')

  // 11. Cleanup: delete the test member
  await fetch(`${BASE}/api/admin/members/${found.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  console.log('11. Cleanup → test member deleted')

  console.log('\n🎉 ALL E2E TESTS PASSED')
}

main().catch((e) => {
  console.error('FATAL:', e)
  process.exit(1)
})

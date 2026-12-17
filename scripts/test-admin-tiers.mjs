// End-to-end test: SUPER creates admin → new admin can't create another admin
// Also tests: SUPER promotes member to admin → new admin can't create/promote more admins
const BASE = 'http://localhost:3000'

async function main() {
  // 1. SUPER admin login
  const superLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const superCookie = (superLogin.headers.get('set-cookie') || '').split(';')[0]
  const superBody = await superLogin.json()
  console.log('1. SUPER admin login →', superLogin.status, '| role:', superBody.role, '| adminRole:', superBody.adminRole)
  if (superBody.adminRole !== 'SUPER') {
    console.error('   ❌ FAIL: default admin should be SUPER')
    process.exit(1)
  }

  // 2. SUPER lists admins — should see canManage: true
  const listRes = await fetch(`${BASE}/api/admin/admins`, {
    headers: { Cookie: superCookie },
  })
  const listBody = await listRes.json()
  console.log('2. SUPER lists admins → canManage:', listBody.canManage, '| count:', listBody.admins.length, '| currentRole:', listBody.currentRole)
  if (!listBody.canManage) {
    console.error('   ❌ FAIL: SUPER admin should have canManage=true')
    process.exit(1)
  }

  // 3. SUPER creates a new Regular Admin
  const unique = Date.now().toString().slice(-5)
  const newAdminUsername = `regular_admin_${unique}`
  const createRes = await fetch(`${BASE}/api/admin/admins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      username: newAdminUsername,
      password: 'regularPass123',
      name: 'Regular Admin Test',
      email: `regular_${unique}@test.com`,
    }),
  })
  const createBody = await createRes.json()
  console.log('3. SUPER creates Regular Admin →', createRes.status, '| username:', createBody.admin?.username)
  if (createRes.status !== 200) {
    console.error('   ❌ FAIL: SUPER should be able to create admin')
    process.exit(1)
  }

  // 4. Login as the new Regular Admin
  const regLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: newAdminUsername, password: 'regularPass123' }),
  })
  const regCookie = (regLogin.headers.get('set-cookie') || '').split(';')[0]
  const regBody = await regLogin.json()
  console.log('4. Regular admin login →', regLogin.status, '| role:', regBody.role, '| adminRole:', regBody.adminRole)
  if (regBody.adminRole !== 'ADMIN') {
    console.error('   ❌ FAIL: created admin should be ADMIN role')
    process.exit(1)
  }

  // 5. Regular admin lists admins — should see canManage: false
  const regListRes = await fetch(`${BASE}/api/admin/admins`, {
    headers: { Cookie: regCookie },
  })
  const regListBody = await regListRes.json()
  console.log('5. Regular admin lists admins → canManage:', regListBody.canManage, '| currentRole:', regListBody.currentRole)
  if (regListBody.canManage) {
    console.error('   ❌ FAIL: regular admin should have canManage=false')
    process.exit(1)
  }

  // 6. Regular admin tries to CREATE another admin → should be FORBIDDEN (403)
  const regCreateRes = await fetch(`${BASE}/api/admin/admins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({
      username: `should_not_exist_${unique}`,
      password: 'shouldNotWork123',
    }),
  })
  console.log('6. Regular admin tries to create admin →', regCreateRes.status, '(should be 403)')
  if (regCreateRes.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT be able to create admins')
    process.exit(1)
  }

  // 7. Regular admin tries to PROMOTE a member → should be FORBIDDEN (403)
  // Get a member ID first
  const membersRes = await fetch(`${BASE}/api/admin/members`, {
    headers: { Cookie: regCookie },
  })
  const membersBody = await membersRes.json()
  const firstMember = membersBody.members?.[0]
  console.log('7a. Regular admin lists members → count:', membersBody.members?.length, '| first:', firstMember?.username)

  const promoteRes = await fetch(`${BASE}/api/admin/admins/promote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ memberId: firstMember.id }),
  })
  console.log('7b. Regular admin tries to promote →', promoteRes.status, '(should be 403)')
  if (promoteRes.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT be able to promote members')
    process.exit(1)
  }

  // 8. Regular admin tries to DELETE the SUPER admin → should be FORBIDDEN (403)
  const superId = listBody.admins.find((a) => a.adminRole === 'SUPER')?.id
  const delRes = await fetch(`${BASE}/api/admin/admins/${superId}`, {
    method: 'DELETE',
    headers: { Cookie: regCookie },
  })
  console.log('8. Regular admin tries to delete SUPER →', delRes.status, '(should be 403)')
  if (delRes.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT be able to delete admins')
    process.exit(1)
  }

  // 9. Regular admin tries to EDIT the SUPER admin's profile → should be FORBIDDEN (403)
  const editRes = await fetch(`${BASE}/api/admin/admins/${superId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ name: 'Hacked Name' }),
  })
  console.log('9. Regular admin tries to edit SUPER →', editRes.status, '(should be 403)')
  if (editRes.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT be able to edit other admins')
    process.exit(1)
  }

  // 10. Regular admin CAN edit their OWN profile → should be OK (200)
  const regAdminId = regListBody.admins.find((a) => a.username === newAdminUsername)?.id
  const selfEditRes = await fetch(`${BASE}/api/admin/admins/${regAdminId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ name: 'Updated Regular Admin' }),
  })
  console.log('10. Regular admin edits own profile →', selfEditRes.status, '(should be 200)')
  if (selfEditRes.status !== 200) {
    console.error('    ❌ FAIL: regular admin should be able to edit own profile')
    process.exit(1)
  }

  // 11. SUPER promotes a member to admin → should SUCCEED
  // Register a fresh member first
  const memberUnique = Date.now().toString().slice(-6)
  const memberEmail = `promote_test_${memberUnique}@test.com`
  const memberUsername = `promote_member_${memberUnique}`
  await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Promote Test',
      email: memberEmail,
      username: memberUsername,
      password: 'memberPass123',
    }),
  })
  // Find that member in SUPER's member list
  const superMembersRes = await fetch(`${BASE}/api/admin/members`, {
    headers: { Cookie: superCookie },
  })
  const superMembersBody = await superMembersRes.json()
  const memberToPromote = superMembersBody.members.find((m) => m.username === memberUsername)
  console.log('11a. SUPER registers member for promotion → found:', !!memberToPromote)

  // Approve the member first (since registration is PENDING)
  await fetch(`${BASE}/api/admin/members/${memberToPromote.id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({}),
  })
  console.log('11b. SUPER approves member for promotion')

  // Now promote the member to admin
  const promoteOkRes = await fetch(`${BASE}/api/admin/admins/promote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ memberId: memberToPromote.id }),
  })
  const promoteOkBody = await promoteOkRes.json()
  console.log('11c. SUPER promotes member →', promoteOkRes.status, '| new admin role:', promoteOkBody.admin?.adminRole, '| generated password:', !!promoteOkBody.generatedPassword)
  if (promoteOkRes.status !== 200 || promoteOkBody.admin?.adminRole !== 'ADMIN') {
    console.error('    ❌ FAIL: SUPER should be able to promote, and promoted should be ADMIN role')
    process.exit(1)
  }

  // 12. The promoted member can now log in as admin with the generated password
  const promotedLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: promoteOkBody.admin.username,
      password: promoteOkBody.generatedPassword,
    }),
  })
  const promotedBody = await promotedLogin.json()
  console.log('12. Promoted member logs in as admin →', promotedLogin.status, '| role:', promotedBody.role, '| adminRole:', promotedBody.adminRole)
  if (promotedBody.role !== 'admin' || promotedBody.adminRole !== 'ADMIN') {
    console.error('    ❌ FAIL: promoted member should log in as ADMIN admin')
    process.exit(1)
  }

  // 13. SUPER tries to delete their own account → should be FORBIDDEN (400)
  const selfDelRes = await fetch(`${BASE}/api/admin/admins/${superId}`, {
    method: 'DELETE',
    headers: { Cookie: superCookie },
  })
  console.log('13. SUPER tries to delete self →', selfDelRes.status, '(should be 400)')
  if (selfDelRes.status !== 400) {
    console.error('    ❌ FAIL: SUPER should not be able to delete own account')
    process.exit(1)
  }

  // 14. Cleanup: delete the test admins
  await fetch(`${BASE}/api/admin/admins/${regAdminId}`, {
    method: 'DELETE',
    headers: { Cookie: superCookie },
  })
  await fetch(`${BASE}/api/admin/admins/${promoteOkBody.admin.id}`, {
    method: 'DELETE',
    headers: { Cookie: superCookie },
  })
  // And delete the test member
  await fetch(`${BASE}/api/admin/members/${memberToPromote.id}`, {
    method: 'DELETE',
    headers: { Cookie: superCookie },
  })
  console.log('14. Cleanup → test admins + member deleted')

  console.log('\n🎉 ALL ADMIN TIER TESTS PASSED')
}

main().catch((e) => {
  console.error('FATAL:', e)
  process.exit(1)
})

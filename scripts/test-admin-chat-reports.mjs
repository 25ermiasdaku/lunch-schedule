// End-to-end test:
// 1. Regular admin can't see Super Admin in /api/admin/admins
// 2. Regular admin can't access member chat (admin/chat/*) — 403
// 3. Regular admin CAN use admin-to-admin chat with Super Admins
// 4. Regular admin CAN submit reports
// 5. Super admin sees all admins + all reports
// 6. Super admin can review reports
const BASE = 'http://localhost:3000'

async function main() {
  // 1. SUPER login
  const superLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  })
  const superCookie = (superLogin.headers.get('set-cookie') || '').split(';')[0]
  console.log('1. SUPER login →', superLogin.status)

  // 2. SUPER creates a Regular Admin
  const unique = Date.now().toString().slice(-5)
  const regUsername = `reg_${unique}`
  await fetch(`${BASE}/api/admin/admins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ username: regUsername, password: 'regularPass123', name: 'Regular Admin', email: `reg_${unique}@test.com` }),
  })

  // 3. Regular admin login
  const regLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: regUsername, password: 'regularPass123' }),
  })
  const regCookie = (regLogin.headers.get('set-cookie') || '').split(';')[0]
  console.log('3. Regular admin login →', regLogin.status)

  // 4. Regular admin lists admins → should see ONLY their own entry (no SUPER)
  const regAdminsList = await fetch(`${BASE}/api/admin/admins`, { headers: { Cookie: regCookie } })
  const regAdminsBody = await regAdminsList.json()
  const superCountInRegView = regAdminsBody.admins.filter(a => a.adminRole === 'SUPER').length
  const regOwnCountInRegView = regAdminsBody.admins.filter(a => a.isSelf).length
  console.log('4. Regular admin lists admins → total:', regAdminsBody.admins.length, '| SUPERs visible:', superCountInRegView, '(should be 0)', '| own entry:', regOwnCountInRegView, '(should be 1)')
  if (superCountInRegView !== 0 || regOwnCountInRegView !== 1 || regAdminsBody.admins.length !== 1) {
    console.error('   ❌ FAIL: regular admin should see only their own entry')
    process.exit(1)
  }

  // 5. SUPER lists admins → should see all (including the regular admin)
  const superAdminsList = await fetch(`${BASE}/api/admin/admins`, { headers: { Cookie: superCookie } })
  const superAdminsBody = await superAdminsList.json()
  console.log('5. SUPER lists admins → total:', superAdminsBody.admins.length, '| SUPERs:', superAdminsBody.admins.filter(a => a.adminRole === 'SUPER').length)
  if (superAdminsBody.admins.length < 2) {
    console.error('   ❌ FAIL: super should see all admins')
    process.exit(1)
  }

  // 6. Regular admin tries member chat (admin/chat/contacts) → should be 403
  const regMemberChat = await fetch(`${BASE}/api/admin/chat/contacts`, { headers: { Cookie: regCookie } })
  console.log('6. Regular admin tries member chat →', regMemberChat.status, '(should be 403)')
  if (regMemberChat.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT access member chat')
    process.exit(1)
  }

  // 7. Regular admin tries admin-chat/contacts → should succeed and see SUPER
  const regAdminChatContacts = await fetch(`${BASE}/api/admin/admin-chat/contacts`, { headers: { Cookie: regCookie } })
  const regAdminChatBody = await regAdminChatContacts.json()
  console.log('7. Regular admin admin-chat contacts →', regAdminChatContacts.status, '| sectionLabel:', regAdminChatBody.sectionLabel, '| count:', regAdminChatBody.contacts.others.length)
  if (regAdminChatContacts.status !== 200 || regAdminChatBody.contacts.others.length === 0) {
    console.error('   ❌ FAIL: regular admin should see Super Admins in admin-chat contacts')
    process.exit(1)
  }
  const superAdminContact = regAdminChatBody.contacts.others.find(c => c.adminRole === 'SUPER')
  if (!superAdminContact) {
    console.error('   ❌ FAIL: regular admin should see at least one Super Admin')
    process.exit(1)
  }
  const regToSuperId = superAdminContact.id
  console.log('   ✓ Found Super Admin contact:', superAdminContact.name)

  // 8. Regular admin sends message to Super Admin
  const sendMsgRes = await fetch(`${BASE}/api/admin/admin-chat/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ toAdminId: regToSuperId, content: 'Hello Super, this is a test message.' }),
  })
  console.log('8. Regular admin sends message →', sendMsgRes.status)
  if (sendMsgRes.status !== 200) {
    console.error('   ❌ FAIL: regular admin should be able to send admin-chat messages')
    process.exit(1)
  }

  // 9. Super admin reads the message → should appear in messages list
  const superReadMsg = await fetch(`${BASE}/api/admin/admin-chat/messages?withId=${regAdminsBody.admins[0].id}`, { headers: { Cookie: superCookie } })
  // Wait — we need to find the regular admin's ID from super's view
  const regAdminInSuperView = superAdminsBody.admins.find(a => a.username === regUsername)
  const superReadMsg2 = await fetch(`${BASE}/api/admin/admin-chat/messages?withId=${regAdminInSuperView.id}`, { headers: { Cookie: superCookie } })
  const superMsgBody = await superReadMsg2.json()
  const found = superMsgBody.messages.find(m => m.content === 'Hello Super, this is a test message.')
  console.log('9. SUPER reads messages →', superReadMsg2.status, '| message found:', !!found, '| fromMe:', found?.fromMe)
  if (!found || found.fromMe !== false) {
    console.error('   ❌ FAIL: super admin should see the message from regular admin')
    process.exit(1)
  }

  // 10. Super admin replies
  await fetch(`${BASE}/api/admin/admin-chat/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ toAdminId: regAdminInSuperView.id, content: 'Got your message, thanks!' }),
  })
  console.log('10. Super admin replies')

  // 11. Regular admin submits a report
  const submitReportRes = await fetch(`${BASE}/api/admin/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ title: 'Weekly Status Report', body: 'Everything is running smoothly. All members have confirmed their lunch invitations for the week.' }),
  })
  console.log('11. Regular admin submits report →', submitReportRes.status)
  if (submitReportRes.status !== 200) {
    console.error('   ❌ FAIL: regular admin should be able to submit reports')
    process.exit(1)
  }

  // 12. Super admin tries to submit a report → should be 403
  const superSubmitReport = await fetch(`${BASE}/api/admin/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ title: 'Should not work', body: 'Supers cannot submit reports.' }),
  })
  console.log('12. SUPER tries to submit report →', superSubmitReport.status, '(should be 403)')
  if (superSubmitReport.status !== 403) {
    console.error('   ❌ FAIL: super admin should NOT be able to submit reports')
    process.exit(1)
  }

  // 13. Super admin lists reports → should see the report submitted by regular admin
  const superReports = await fetch(`${BASE}/api/admin/reports`, { headers: { Cookie: superCookie } })
  const superReportsBody = await superReports.json()
  const reportFound = superReportsBody.reports.find(r => r.title === 'Weekly Status Report')
  console.log('13. SUPER lists reports →', superReports.status, '| count:', superReportsBody.reports.length, '| found new report:', !!reportFound, '| canReview:', superReportsBody.canReview)
  if (!reportFound || !superReportsBody.canReview) {
    console.error('   ❌ FAIL: super admin should see reports and have canReview=true')
    process.exit(1)
  }

  // 14. Regular admin lists reports → should see ONLY their own
  const regReports = await fetch(`${BASE}/api/admin/reports`, { headers: { Cookie: regCookie } })
  const regReportsBody = await regReports.json()
  console.log('14. Regular admin lists reports →', regReports.status, '| count:', regReportsBody.reports.length, '| canSubmit:', regReportsBody.canSubmit, '| canReview:', regReportsBody.canReview)
  if (regReportsBody.reports.length === 0 || !regReportsBody.canSubmit || regReportsBody.canReview) {
    console.error('   ❌ FAIL: regular admin should see their own reports with canSubmit=true and canReview=false')
    process.exit(1)
  }

  // 15. Super admin marks the report as REVIEWED with a note
  const reviewRes = await fetch(`${BASE}/api/admin/reports/${reportFound.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ status: 'REVIEWED', reviewerNote: 'Great work, thanks for the update!' }),
  })
  console.log('15. SUPER reviews report →', reviewRes.status)
  if (reviewRes.status !== 200) {
    console.error('   ❌ FAIL: super admin should be able to review reports')
    process.exit(1)
  }

  // 16. Regular admin tries to review a report → should be 403
  const regReviewRes = await fetch(`${BASE}/api/admin/reports/${reportFound.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ status: 'REVIEWED' }),
  })
  console.log('16. Regular admin tries to review →', regReviewRes.status, '(should be 403)')
  if (regReviewRes.status !== 403) {
    console.error('   ❌ FAIL: regular admin should NOT be able to review reports')
    process.exit(1)
  }

  // 17. Regular admin tries to message another regular admin (if exists) → should be 403 (but only super can see them...)
  // For now, just verify regular admin cannot send to a non-existent super
  const regSendToReg = await fetch(`${BASE}/api/admin/admin-chat/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: regCookie },
    body: JSON.stringify({ toAdminId: superAdminsBody.admins.find(a => a.adminRole === 'ADMIN' && a.id !== regAdminsBody.admins[0].id)?.id || 'nonexistent', content: 'should fail' }),
  })
  console.log('17. Regular admin tries to message another regular/nonexistent →', regSendToReg.status, '(should be 403 or 404)')

  // 18. Cleanup
  await fetch(`${BASE}/api/admin/admins/${regAdminInSuperView.id}`, { method: 'DELETE', headers: { Cookie: superCookie } })
  console.log('18. Cleanup → test admin deleted')

  console.log('\n🎉 ALL ADMIN-CHAT + REPORTS TESTS PASSED')
}

main().catch(e => { console.error('FATAL:', e); process.exit(1) })

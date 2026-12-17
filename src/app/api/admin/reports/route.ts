import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/reports
//
// Returns reports visible to the current admin:
//  - SUPER admin sees ALL reports (from every Regular Admin).
//  - Regular ADMIN sees only their OWN submitted reports.
//
// Optional query param: ?status=SUBMITTED|REVIEWED|ARCHIVED to filter
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const isSuper = isSuperAdmin(session)
  const statusFilter = req.nextUrl.searchParams.get('status')

  const where: any = {}
  if (!isSuper) {
    // Regular admins see only their own reports
    where.fromAdminId = session.id
  }
  if (statusFilter && ['SUBMITTED', 'REVIEWED', 'ARCHIVED'].includes(statusFilter)) {
    where.status = statusFilter
  }

  const reports = await db.adminReport.findMany({
    where,
    include: {
      fromAdmin: { select: { id: true, name: true, username: true, adminRole: true } },
      reviewer: { select: { id: true, name: true, username: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({
    reports: reports.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      status: r.status,
      reviewerNote: r.reviewerNote,
      reviewedAt: r.reviewedAt,
      reviewedBy: r.reviewer ? { id: r.reviewer.id, name: r.reviewer.name, username: r.reviewer.username } : null,
      createdAt: r.createdAt,
      fromAdmin: {
        id: r.fromAdmin.id,
        name: r.fromAdmin.name,
        username: r.fromAdmin.username,
        adminRole: r.fromAdmin.adminRole,
      },
    })),
    canReview: isSuper, // only super admins can mark reports as reviewed
    canSubmit: !isSuper, // only regular admins submit reports (supers see all)
    myRole: session.adminRole,
  })
}

// POST /api/admin/reports
//
// Submit a new report. ONLY Regular Admins can submit reports (they go to Super Admins for review).
// Body: { title, body }
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Only Regular Admins submit reports. Super Admins see all reports and review them.
  if (isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Super Admins do not submit reports. They review reports submitted by Regular Admins.' },
      { status: 403 }
    )
  }

  try {
    const { title, body } = await req.json()
    if (!title?.trim() || !body?.trim()) {
      return NextResponse.json({ error: 'Title and body are required' }, { status: 400 })
    }
    if (title.length > 200) {
      return NextResponse.json({ error: 'Title must be 200 characters or fewer' }, { status: 400 })
    }
    if (body.length > 10000) {
      return NextResponse.json({ error: 'Body must be 10,000 characters or fewer' }, { status: 400 })
    }

    const report = await db.adminReport.create({
      data: {
        fromAdminId: session.id,
        title: title.trim(),
        body: body.trim(),
        status: 'SUBMITTED',
      },
      include: {
        fromAdmin: { select: { id: true, name: true, username: true, adminRole: true } },
      },
    })

    return NextResponse.json({
      report: {
        id: report.id,
        title: report.title,
        body: report.body,
        status: report.status,
        reviewerNote: report.reviewerNote,
        reviewedAt: report.reviewedAt,
        reviewedBy: null,
        createdAt: report.createdAt,
        fromAdmin: {
          id: report.fromAdmin.id,
          name: report.fromAdmin.name,
          username: report.fromAdmin.username,
          adminRole: report.fromAdmin.adminRole,
        },
      },
    })
  } catch (e: any) {
    console.error('Create report error:', e)
    return NextResponse.json({ error: 'Failed to submit report: ' + e.message }, { status: 500 })
  }
}

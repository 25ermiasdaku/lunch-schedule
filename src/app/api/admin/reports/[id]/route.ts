import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// PATCH /api/admin/reports/[id]
//
// Update a report's status or add a reviewer note. SUPER admins only.
//
// Body: { status?, reviewerNote? }
//  - status: 'REVIEWED' | 'ARCHIVED' (cannot revert to SUBMITTED)
//  - reviewerNote: optional note (max 1000 chars)
//
// When a super admin reviews a report:
//  - status changes to REVIEWED (or ARCHIVED if explicitly set)
//  - reviewedAt is set to now
//  - reviewedById is set to the super admin's id
//  - reviewerNote is saved (if provided)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can review reports.' },
      { status: 403 }
    )
  }
  const superSession = session

  try {
    const { id } = await params
    const { status, reviewerNote } = await req.json()

    const existing = await db.adminReport.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    const updates: any = {}
    if (status && ['REVIEWED', 'ARCHIVED'].includes(status)) {
      updates.status = status
      updates.reviewedAt = new Date()
      updates.reviewedById = superSession.id
    }
    if (reviewerNote !== undefined) {
      updates.reviewerNote = reviewerNote?.trim().slice(0, 1000) || null
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true, message: 'No changes' })
    }

    const updated = await db.adminReport.update({
      where: { id },
      data: updates,
      include: {
        fromAdmin: { select: { id: true, name: true, username: true, adminRole: true } },
        reviewer: { select: { id: true, name: true, username: true } },
      },
    })

    return NextResponse.json({
      report: {
        id: updated.id,
        title: updated.title,
        body: updated.body,
        status: updated.status,
        reviewerNote: updated.reviewerNote,
        reviewedAt: updated.reviewedAt,
        reviewedBy: updated.reviewer ? { id: updated.reviewer.id, name: updated.reviewer.name, username: updated.reviewer.username } : null,
        createdAt: updated.createdAt,
        fromAdmin: {
          id: updated.fromAdmin.id,
          name: updated.fromAdmin.name,
          username: updated.fromAdmin.username,
          adminRole: updated.fromAdmin.adminRole,
        },
      },
    })
  } catch (e: any) {
    console.error('Update report error:', e)
    return NextResponse.json({ error: 'Failed to update report: ' + e.message }, { status: 500 })
  }
}

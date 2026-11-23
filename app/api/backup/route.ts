import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { requireAdmin } from '@/lib/apiMiddleware';

export async function GET(request: NextRequest) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const db = mongoose.connection.db;
    if (!db) {
      return NextResponse.json({ error: 'Database not connected' }, { status: 500 });
    }

    const collections = await db.listCollections().toArray();

    const collMap: Record<string, unknown[]> = {};
    const summaryMap: Record<string, number> = {};

    for (const col of collections) {
      const name = col.name;
      if (name.startsWith('system.')) continue;

      let docs = await db.collection(name).find({}).toArray();

      // Mask passwordHash from users for security
      if (name === 'users') {
        docs = docs.map((u) => {
          const { passwordHash, ...rest } = u;
          return rest;
        });
      }

      collMap[name] = docs;
      summaryMap[name] = docs.length;
    }

    // Build human-readable client report so users can easily understand client records
    const rawClients = (collMap['clients'] || []) as Array<Record<string, any>>;
    const rawStatuses = (collMap['statuses'] || []) as Array<Record<string, any>>;
    const statusMap = new Map(rawStatuses.map((s) => [String(s._id), s.name]));

    const readableClients = rawClients.map((c) => {
      const statusName = statusMap.get(String(c.status)) || 'Lead';
      const balance = Math.max(0, (c.workPrice || 0) - (c.advancePaid || 0));
      return {
        clientName: c.name || 'Unnamed Client',
        phoneNumber: c.phone || 'No phone',
        currentStage: statusName,
        eventDate: c.date ? new Date(c.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set',
        location: c.district ? `${c.district} (${c.location || 'Venue not specified'})` : (c.location || 'Not set'),
        packageRate: `₹${(c.workPrice || 0).toLocaleString('en-IN')}`,
        advancePaid: `₹${(c.advancePaid || 0).toLocaleString('en-IN')}`,
        remainingBalance: `₹${balance.toLocaleString('en-IN')}`,
        paymentStatus: c.paymentStatus || (balance === 0 ? 'fully-paid' : c.advancePaid > 0 ? 'advance-received' : 'unpaid'),
        inclusions: c.requirements || [],
        deliverablesSummary: (c.deliverables || []).map((d: any) => `${d.title}: ${d.status === 'completed' ? 'Delivered' : d.status === 'in-progress' ? 'Editing' : 'Pending'}`).join(' | '),
        latestNotes: (c.notes || []).map((n: any) => n.content).join('; '),
      };
    });

    const backupData: Record<string, unknown> = {
      title: 'Studio Management - Client Records & Studio Backup',
      exportedAt: new Date().toISOString(),
      formattedExportDate: new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      totalClientsCount: readableClients.length,
      clientRecordsSummary: readableClients,
      collections: collMap,
      summary: summaryMap,
    };

    const jsonStr = JSON.stringify(backupData, null, 2);
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `crm_backup_${dateStr}.json`;

    return new NextResponse(jsonStr, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err: unknown) {
    console.error('Backup API error:', err);
    const msg = err instanceof Error ? err.message : 'Backup generation failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

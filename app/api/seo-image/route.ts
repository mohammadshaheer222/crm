import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { connectDB } from '@/lib/db';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    const superAdmin = await User.findOne({
      role: 'superadmin',
      avatarUrl: { $exists: true, $nin: ['', null] },
    })
      .select('avatarUrl')
      .lean();

    const avatarUrl = superAdmin?.avatarUrl;

    if (avatarUrl && avatarUrl.startsWith('data:image/')) {
      const match = avatarUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': mimeType,
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        });
      }
    }

    if (avatarUrl && (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://'))) {
      return NextResponse.redirect(avatarUrl);
    }
  } catch {
    // Fall through to default static icon
  }

  try {
    const fallbackPath = path.join(process.cwd(), 'public', 'icon.png');
    const fileBuf = await readFile(fallbackPath);
    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

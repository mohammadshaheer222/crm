import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ message: 'Admin logged out successfully' });
  response.cookies.delete('admin-token');
  return response;
}

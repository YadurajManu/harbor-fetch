import { authenticate, currentEmail, endSession } from '../../../../lib/auth';

export async function POST(request, { params }) {
  const { action } = await params;
  if (request.headers.get('origin') || request.headers.get('content-type') !== 'application/json') {
    return Response.json({error:'Use the Swarm CLI.'}, {status:403});
  }
  if (action === 'logout') {
    await endSession();
    return Response.json({ok:true});
  }
  if (!['signup','login'].includes(action)) return Response.json({error:'Unknown action'}, {status:404});
  const data = await request.json().catch(() => null);
  const email = String(data?.email || '').trim().toLowerCase();
  const password = data?.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length > 256 || password.length < (action === 'signup' ? 12 : 1)) {
    return Response.json({error:'Enter a valid email and password. Signup requires 12 or more characters.'},{status:400});
  }
  const error = await authenticate(email,password,action === 'signup');
  if (error) return Response.json({error:error === 'slow' ? 'Try again in 15 minutes.' : 'Could not sign in or create the account.'},{status:error === 'slow' ? 429 : 401});
  return Response.json({email});
}

export async function GET(request,{params}) {
  if ((await params).action !== 'me') return new Response(null,{status:404});
  const email = await currentEmail();
  return Response.json({email},{status:email ? 200 : 401, headers:{'Cache-Control':'no-store'}});
}

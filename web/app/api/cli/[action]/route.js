import firebaseConfig from '../../../../lib/firebase-config.json';
const key=process.env.NEXT_PUBLIC_FIREBASE_API_KEY||firebaseConfig.apiKey;
export async function POST(request,{params}){
 const {action}=await params;
 if(!['signup','login'].includes(action))return Response.json({error:'Unknown action'},{status:404});
 if(request.headers.get('origin'))return Response.json({error:'Use the Swarm CLI.'},{status:403});
 const value=await request.json().catch(()=>null);
 const email=String(value?.email||'').trim().toLowerCase(),password=value?.password;
 if(!key)return Response.json({error:'Firebase is not configured.'},{status:503});
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof password!=='string'||password.length<1||password.length>256||(action==='signup'&&password.length<12))return Response.json({error:'Enter a valid email and password. Signup requires 12 or more characters.'},{status:400});
 const endpoint=action==='signup'?'signUp':'signInWithPassword';
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+endpoint+'?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(10000)});
 const data=await response.json();
 if(!response.ok)return Response.json({error:data.error?.message==='EMAIL_EXISTS'?'This email already has an account.':data.error?.message==='TOO_MANY_ATTEMPTS_TRY_LATER'?'Too many attempts. Try again later.':'Check your email and password.'},{status:response.status});
 return Response.json({email:data.email,idToken:data.idToken,refreshToken:data.refreshToken,expiresIn:data.expiresIn});
}

export async function GET(request,{params}) {
  const {action}=await params;
  if(action!=='config')return Response.json({error:'Unknown action'},{status:404});
  return Response.json({apiKey:key,projectId:firebaseConfig.projectId},{headers:{'Cache-Control':'public, max-age=3600'}});
}

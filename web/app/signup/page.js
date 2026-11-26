import AccountForm from '../AccountForm';
export const metadata = { title: 'signup | Swarm' };
export default function Page({ searchParams }) {
  return <AccountForm mode="signup" searchParams={searchParams}/>;
}

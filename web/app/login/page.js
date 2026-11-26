import AccountForm from '../AccountForm';
export const metadata = { title: 'login | Swarm' };
export default function Page({ searchParams }) {
  return <AccountForm mode="login" searchParams={searchParams}/>;
}

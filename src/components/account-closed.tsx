import {LogoutButton} from './logout-button';
export function AccountClosed({adminEmail='',revoked=false}:{adminEmail?:string;revoked?:boolean}){
 return <main className="auth-page"><section className="auth-card"><div className="auth-logo">!</div><h1>{revoked?'Dashboard access revoked':'Your dashboard is closed by the admin'}</h1><p>Please contact the administrator to restore access to your account.</p>{adminEmail&&<a className="btn" href={'mailto:'+adminEmail}>Contact admin</a>}<LogoutButton/></section></main>;
}

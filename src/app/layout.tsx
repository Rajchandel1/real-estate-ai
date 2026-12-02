import {Suspense} from 'react';
import {NavigationFeedback} from '@/components/navigation-feedback';
import type {Metadata} from 'next';import './globals.css';
export const metadata:Metadata={title:'Spac | Real Estate CRM',description:'Broker CRM and branded property catalogue'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Suspense fallback={null}><NavigationFeedback/></Suspense>{children}</body></html>}

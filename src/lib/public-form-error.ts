/** Only messages deliberately marked safe may be returned by a public server action. */
export class PublicFormError extends Error{
 constructor(readonly code:string,message:string){super(message);this.name='PublicFormError'}
}
export const formUnavailable=()=>new PublicFormError('FORM_UNAVAILABLE','Enquiries are temporarily unavailable. Please contact the agency by phone or try again later.');
export function submissionErrorMessage(error:unknown){
 const message=error instanceof Error?error.message:'';
 return !message||/Server Components render|digest property|Failed to fetch|Load failed|Failed to find Server Action/i.test(message)?'Could not send your enquiry. Please try again shortly.':message;
}

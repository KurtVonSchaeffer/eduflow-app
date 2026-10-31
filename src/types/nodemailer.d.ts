// Minimal typing for the slice of nodemailer that src/lib/mailer.ts uses.
// nodemailer and @types/nodemailer are in package.json; this ambient declaration keeps
// typecheck passing where node_modules predates them. Delete it once both are installed
// everywhere (the full @types package is then used instead).
declare module "nodemailer" {
  interface SendMailOptions {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }
  interface Transporter {
    sendMail(options: SendMailOptions): Promise<{ messageId: string }>;
  }
  export function createTransport(url: string): Transporter;
}

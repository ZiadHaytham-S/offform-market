# Email verification and OTP storage

Registration is a two-step operation. An unverified signup cannot log in or place an order. Email verification proves control of the inbox; it does not limit registration to a private list of approved people.

## Request lifecycle

1. `POST /api/auth/register` validates the name, email and password. The password is hashed with bcrypt. A cryptographically random six-digit OTP is generated.
2. A pending record is stored in MongoDB's `emailverifications` collection. The OTP itself is **never** stored, returned in JSON, or printed in application logs.
3. Nodemailer delivers the OTP through the SMTP provider configured in the environment. Only after the provider accepts the message is the record marked delivered. SMTP acceptance does not guarantee inbox placement; provider delivery/bounce monitoring is still needed.
4. The response directs the frontend to the verification screen. No access token or session cookie is issued yet.
5. `POST /api/auth/verify-email` atomically reserves an attempt, checks expiry and the code's HMAC, and consumes the pending record inside a MongoDB transaction that also creates the verified user.
6. Only successful verification issues a JWT. Next.js puts it in an HttpOnly cookie and returns the safe user object to the browser.

## What is stored

| Field | Purpose |
| --- | --- |
| email, name | Pending account identity |
| passwordHash | Bcrypt password hash, excluded from ordinary queries |
| codeHash | HMAC-SHA256 of the email and OTP, excluded from ordinary queries |
| expiresAt | Code validity, 10 minutes |
| attempts | At most five verification attempts for the current code |
| nextSendAt | At least 60 seconds between email sends |
| sentCount | At most five sends per pending address within its retention window |
| delivered | Whether the SMTP provider accepted this message |
| consumedAt | Marks a code as already used |
| purgeAt | MongoDB TTL cleanup after 24 hours |

`OTP_SECRET` is the HMAC key. If it is empty, the API uses `JWT_SECRET`. A keyed hash prevents someone who only obtains the database from testing all one million possible codes offline. Verification uses a timing-safe hash comparison.

When verification succeeds, the pending `passwordHash` and `codeHash` are removed. The actual user contains the bcrypt password hash and `emailVerifiedAt`. MongoDB TTL deletion is asynchronous: security checks always use `expiresAt` directly and never rely on cleanup timing.

Resending invalidates the previous challenge and resets its attempt counter. Failed delivery expires the challenge and creates no user account. The UI must not claim success if SMTP fails. Test suites replace the mail service with a test double; production has no OTP bypass, fixed test code, console-email mode or endpoint exposing codes.

## SMTP setup

The backend already uses Nodemailer in `src/auth/mail.service.ts`. The message "Email delivery is not configured" means one or more sender settings below are empty; installing another mail library will not fix it.

### Gmail with Nodemailer

Enable Google 2-Step Verification for the sender account, then create an [App Password](https://myaccount.google.com/apppasswords). Set these in `backend/.env` (not `.env.example` and not another project's environment file):

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-sender@gmail.com
SMTP_PASSWORD=your-16-character-app-password
MAIL_FROM="OFFFORM Market <your-sender@gmail.com>"
```

Replace the example values with your sender credentials. Use the App Password, not your normal Google password, and keep it out of chat and source control. Restart the backend after saving because environment changes do not update a running process. The signup email field is the recipient; the SMTP user is the store's sender. See [Nodemailer's Gmail guide](https://nodemailer.com/guides/using-gmail) for account restrictions and OAuth2 alternatives.

### Other SMTP providers

Set these privately in `backend/.env` for local development, or in the backend hosting environment for deployment:

```dotenv
SMTP_HOST=your-provider-smtp-host
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
MAIL_FROM="OFFFORM Market <verified-sender@your-domain.example>"
```

Port 465 uses implicit TLS. Other ports require STARTTLS. The sender/domain must be authorized by the provider. Use provider-issued SMTP credentials, not an ordinary account password unless that provider explicitly supports it. Do not commit these values.

After configuration, register an email inbox you control, verify inbox/spam placement, enter its code, then sign out and sign in. Receiving a real message must be checked with the actual provider; isolated tests cannot prove deliverability.

The administrator created by `seed` is explicitly provisioned with the private environment credentials. Seed does not verify, alter, or promote existing users automatically. Old unverified users from a previous database version remain blocked and require an explicit migration/re-verification policy.

## References

- [OWASP one-time code guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)
- [Nodemailer SMTP transport and TLS](https://nodemailer.com/smtp)

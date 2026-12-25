/** Gives an existing account the admin role: npm run make-admin -- someone@mail.com */
import { client, users } from '../config/db.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Write the email of an account: npm run make-admin -- someone@mail.com');
  process.exit(1);
}
const { matchedCount } = await users.updateOne({ email }, { $set: { role: 'admin', status: 'active' } });
console.log(matchedCount ? `${email} is now an admin.` : `No account uses ${email}. Register on the website first.`);
await client.close();

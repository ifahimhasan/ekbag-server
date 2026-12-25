/**
 * Fills the database with sample people, requests and contributions.
 * It only removes what an earlier seed created. Real accounts stay as they are.
 *
 *   npm run seed
 */
import { ObjectId } from 'mongodb';
import { client, db, donationRequests, ensureIndexes, fundings, users } from '../config/db.js';
import { DISTRICTS } from '../data/districts.js';
import { auth } from '../lib/auth.js';
import { BLOOD_GROUPS, type BloodGroup, type DonationRequest, type Funding, type Role, type Status } from '../types.js';
import { dayNumber, dhakaDate, fromDayNumber } from '../utils/date.js';

const password = process.env.SEED_PASSWORD?.trim();
if (!password || password.length < 6) {
  console.error('Set SEED_PASSWORD in .env first (6 characters or more).');
  process.exit(1);
}

type Person = [name: string, group: BloodGroup, district: string, upazila: string, role?: Role, blocked?: boolean];

const PEOPLE: Person[] = [
  ['Nusrat Jahan', 'O+', 'Dhaka', 'Savar'],
  ['Tariq Aziz', 'A+', 'Dhaka', 'Keraniganj', 'volunteer'],
  ['Sadia Karim', 'B+', 'Gazipur', 'Sreepur', 'admin'],
  ['Imran Hossain', 'O+', 'Dhaka', 'Dhamrai'],
  ['Arif Hossain', 'O+', 'Dhaka', 'Savar'],
  ['Farhana Islam', 'O+', 'Dhaka', 'Savar'],
  ['Sajid Rahman', 'O+', 'Dhaka', 'Savar'],
  ['Mahmud Hasan', 'O-', 'Dhaka', 'Savar'],
  ['Ruma Akter', 'O+', 'Dhaka', 'Savar'],
  ['Kawsar Ahmed', 'B-', 'Sylhet', 'Sylhet Sadar'],
  ['Lamia Chowdhury', 'A-', 'Bogura', 'Bogura Sadar'],
  ['Shakil Mia', 'AB+', 'Dhaka', 'Keraniganj', 'volunteer'],
  ['Tania Sultana', 'A+', 'Chattogram', 'Mirsarai'],
  ['Rakib Uddin', 'O-', 'Rajshahi', 'Paba', 'donor', true],
  ['Sumaiya Khan', 'B+', 'Cumilla', 'Laksam'],
  ['Jubayer Alam', 'A+', 'Khulna', 'Dumuria'],
  ['Mim Akter', 'AB-', 'Dhaka', 'Savar'],
  ['Nayeem Islam', 'B+', 'Dhaka', 'Savar'],
  ['Priya Das', 'O+', 'Sylhet', 'Beanibazar'],
  ['Fahad Kabir', 'A+', 'Dhaka', 'Savar', 'donor', true],
  ['Rokeya Begum', 'B+', 'Barishal', 'Babuganj'],
  ['Sohel Rana', 'O+', 'Rangpur', 'Pirganj'],
  ['Anika Tabassum', 'A-', 'Dhaka', 'Dhamrai'],
  ['Masud Parvez', 'O+', 'Gazipur', 'Kaliakair'],
];

// The first three are the sample accounts on the login page.
const DEMO = ['donor@example.com', 'volunteer@example.com', 'admin@example.com'];
const emailOf = (index: number) => DEMO[index] ?? `${PEOPLE[index]![0].toLowerCase().replace(' ', '.')}@example.com`;

type Sample = [
  recipient: string,
  group: BloodGroup,
  district: string,
  upazila: string,
  daysAhead: number,
  time: string,
  status: Status,
  requester: number,
  donor: number | null,
  daysOld: number,
];

const REQUESTS: Sample[] = [
  ['Rahima Khatun', 'O+', 'Dhaka', 'Savar', 3, '10:30', 'pending', 14, null, 1],
  ['Tanvir Hasan', 'B-', 'Sylhet', 'Sylhet Sadar', 4, '09:00', 'pending', 18, null, 1],
  ['Shirin Akter', 'AB+', 'Dhaka', 'Keraniganj', 6, '16:00', 'pending', 11, null, 2],
  ['Kamal Uddin', 'A-', 'Bogura', 'Bogura Sadar', 7, '11:15', 'pending', 10, null, 0],
  ['Nasrin Sultana', 'A+', 'Chattogram', 'Mirsarai', 9, '08:30', 'pending', 12, null, 3],
  ['Jahid Islam', 'O-', 'Rajshahi', 'Paba', 10, '14:00', 'pending', 21, null, 0],
  ['Selina Begum', 'O+', 'Dhaka', 'Dhamrai', 5, '12:00', 'pending', 0, null, 1],
  ['Abdul Karim', 'A+', 'Dhaka', 'Savar', 2, '15:30', 'inprogress', 0, 3, 4],
  ['Shahana Parvin', 'O-', 'Gazipur', 'Sreepur', 13, '09:30', 'pending', 0, null, 0],
  ['Rafiq Uddin', 'B+', 'Dhaka', 'Savar', -12, '10:00', 'done', 0, 17, 16],
  ['Mitu Akter', 'AB-', 'Dhaka', 'Keraniganj', -20, '11:00', 'canceled', 0, 16, 24],
  ['Habib Rahman', 'O+', 'Dhaka', 'Savar', -41, '13:00', 'done', 0, 4, 46],
  ['Laila Khatun', 'A+', 'Dhaka', 'Savar', -68, '10:15', 'done', 0, 1, 75],
  ['Monir Hossain', 'B+', 'Cumilla', 'Laksam', 11, '10:00', 'pending', 14, null, 2],
  ['Asma Khatun', 'A+', 'Khulna', 'Dumuria', 12, '17:00', 'pending', 15, null, 5],
  ['Delwar Hossain', 'O+', 'Rangpur', 'Pirganj', 14, '09:45', 'pending', 21, null, 4],
  ['Jesmin Ara', 'B+', 'Barishal', 'Babuganj', 15, '12:30', 'pending', 20, null, 6],
  ['Nur Alam', 'AB+', 'Sylhet', 'Beanibazar', 17, '11:00', 'pending', 18, null, 6],
  ['Kohinoor Begum', 'O+', 'Gazipur', 'Kaliakair', 19, '10:30', 'pending', 23, null, 3],
  ['Bilkis Banu', 'O+', 'Dhaka', 'Savar', 2, '09:00', 'inprogress', 5, 4, 5],
  ['Yusuf Ali', 'A-', 'Dhaka', 'Dhamrai', 3, '13:15', 'inprogress', 22, 10, 6],
  ['Ratna Das', 'B-', 'Sylhet', 'Sylhet Sadar', 4, '16:30', 'inprogress', 18, 9, 2],
];

// Older, closed requests give the dashboard charts something to show.
const FIRST = ['Salma', 'Jamal', 'Rehana', 'Babul', 'Nargis', 'Faruk', 'Hasina', 'Ripon', 'Moyna', 'Aslam', 'Parul', 'Liton'];
const LAST = ['Begum', 'Mia', 'Akter', 'Hossain', 'Khatun', 'Sarker', 'Ali'];
const AGES = [8, 9, 11, 13, 15, 18, 20, 23, 27, 31, 36, 42, 47, 55, 63, 72, 80, 95, 104, 118, 133, 150, 166, 185, 204, 226, 247, 272, 300, 328];
AGES.forEach((age, i) => {
  const [, , district, upazila] = PEOPLE[3 + (i % 20)]!;
  REQUESTS.push([
    `${FIRST[i % 12]} ${LAST[i % 7]}`,
    BLOOD_GROUPS[(i * 3 + 1) % 8]!,
    district,
    upazila,
    5 - age,
    ['10:00', '11:30', '15:00'][i % 3]!,
    i % 6 === 4 ? 'canceled' : 'done',
    3 + (i % 20),
    3 + ((i * 7 + 2) % 20),
    age,
  ]);
});

const REASONS = [
  'My mother has an operation on this day and the doctor asked for one bag of blood. Any help means a lot to our family.',
  'The patient has thalassemia and needs blood every month. We could not find a donor this time.',
  'He was hurt in a road accident and is waiting for surgery. Please come if you can.',
  'She is expecting a baby and her hemoglobin is low. The hospital asked us to keep one bag ready.',
];
const AMOUNTS = [500, 1000, 200, 2000, 500, 300, 1500, 500, 1000, 200, 5000, 500, 250, 1000, 700, 500, 2000, 300, 500, 1000];

for (const [name, , district, upazila] of PEOPLE) {
  if (!DISTRICTS[district]?.includes(upazila)) throw new Error(`${name}: ${upazila} is not in ${district}`);
}

await ensureIndexes();

// 1. Remove the earlier sample data
const emails = PEOPLE.map((_, index) => emailOf(index));
const old = await users.find({ email: { $in: emails } }).toArray();
const oldIds = old.map((user) => user._id);
await Promise.all([
  db.collection('account').deleteMany({ userId: { $in: oldIds } }),
  db.collection('session').deleteMany({ userId: { $in: oldIds } }),
  donationRequests.deleteMany({ requesterId: { $in: oldIds.map(String) } }),
  fundings.deleteMany({ paymentIntentId: /^sample_/ }),
]);
await users.deleteMany({ _id: { $in: oldIds } });

// 2. People. Better Auth creates them, so their passwords are hashed the normal way.
const now = Date.now();
const ago = (days: number, hours = 0) => new Date(now - days * 86_400_000 - hours * 3_600_000);
const ids: string[] = [];
for (const [index, [name, bloodGroup, district, upazila, role = 'donor', blocked = false]] of PEOPLE.entries()) {
  const { user } = await auth.api.signUpEmail({
    body: { name, email: emailOf(index), password, bloodGroup, district, upazila },
  });
  ids.push(user.id);
  await users.updateOne(
    { _id: new ObjectId(user.id) },
    { $set: { role, status: blocked ? 'blocked' : 'active', createdAt: ago(PEOPLE.length - index + 340) } },
  );
}
await db.collection('session').deleteMany({ userId: { $in: ids.map((id) => new ObjectId(id)) } });

// 3. Requests
const today = dayNumber(dhakaDate());
await donationRequests.insertMany(
  REQUESTS.map(([recipientName, bloodGroup, district, upazila, ahead, donationTime, status, requester, donor, age], i) => ({
    requesterId: ids[requester]!,
    requesterName: PEOPLE[requester]![0],
    requesterEmail: emailOf(requester),
    recipientName,
    district,
    upazila,
    hospital: `${upazila.replace(/ Sadar$/, '')} Upazila Health Complex`,
    address: `Hospital Road, ${upazila}, ${district}`,
    bloodGroup,
    donationDate: fromDayNumber(today + ahead),
    donationTime,
    message: REASONS[i % REASONS.length]!,
    status,
    donor: donor === null ? null : { id: ids[donor]!, name: PEOPLE[donor]![0], email: emailOf(donor) },
    createdAt: ago(age, i % 5),
    updatedAt: ago(age, i % 5),
  })) as unknown as DonationRequest[],
);

// 4. Contributions
await fundings.insertMany(
  AMOUNTS.map((amount, i) => {
    const person = (i * 5 + 3) % PEOPLE.length;
    return {
      userId: ids[person]!,
      name: PEOPLE[person]![0],
      email: emailOf(person),
      amount,
      paymentIntentId: `sample_${i}`,
      createdAt: ago(i * 4 + 1),
    };
  }) as unknown as Funding[],
);

console.log(`Done: ${PEOPLE.length} people, ${REQUESTS.length} requests, ${AMOUNTS.length} contributions.`);
console.log(`Sample logins (password from SEED_PASSWORD):\n  ${DEMO.join('\n  ')}`);
await client.close();

import bcrypt from 'bcrypt';

const password = process.argv[2] || 'Passw0rd!';
const rounds = Number(process.argv[3] || 10);

const hash = await bcrypt.hash(password, rounds);
console.log(hash);

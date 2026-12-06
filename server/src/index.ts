import express from 'express';
import cors from 'cors';
import { getDashboard } from './dashboard';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/dashboard', (req, res) => {
  const { service, from, to } = req.query;
  const isString = (value: unknown): value is string => typeof value === 'string';
  if ((service !== undefined && !isString(service)) || (from !== undefined && !isString(from)) || (to !== undefined && !isString(to))) {
    return res.status(400).json({ error: 'service, from and to must be strings.' });
  }
  if (isString(from) && isString(to) && from > to) return res.status(400).json({ error: '`from` must be before or equal to `to`.' });
  return res.json(getDashboard({ service: isString(service) ? service : 'all', from: isString(from) ? from : undefined, to: isString(to) ? to : undefined }));
});

app.listen(PORT, () => console.log(`API listening at http://localhost:${PORT}`));

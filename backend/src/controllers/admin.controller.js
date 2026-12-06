import * as adminService from '../services/admin.service.js';
import { getBootstrapData } from '../services/bootstrap.service.js';
import { verifyConnection } from '../config/database.js';

export async function bootstrap(req, res) {
  const data = await getBootstrapData(req.user);
  res.json({ success: true, data });
}

export async function stats(req, res) {
  const data = await adminService.getAdminStats();
  res.json({ success: true, data });
}

export async function report(req, res) {
  const data = await adminService.getAdminReport({
    startDate: req.query.startDate,
    endDate: req.query.endDate,
    routeId: req.query.routeId,
  });
  res.json({ success: true, data });
}

export async function exportSnapshot(req, res) {
  const data = await adminService.exportSnapshot(req.user);
  res.json({ success: true, data });
}

export async function health(req, res) {
  res.json({
    success: true,
    data: { status: 'ok', service: 'busgo-api', timestamp: new Date().toISOString() },
  });
}

export async function databaseHealth(req, res) {
  const info = await verifyConnection();
  res.json({
    success: true,
    data: {
      status: 'ok',
      database: info.db,
      version: info.version,
      timestamp: new Date().toISOString(),
    },
  });
}

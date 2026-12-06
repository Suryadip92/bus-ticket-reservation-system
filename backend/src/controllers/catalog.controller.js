import * as catalogService from '../services/catalog.service.js';

export async function listBuses(req, res) {
  const data = await catalogService.listBuses({ search: req.query.search });
  res.json({ success: true, data });
}

export async function getBus(req, res) {
  const data = await catalogService.getBus(req.params.id);
  res.json({ success: true, data });
}

export async function createBus(req, res) {
  const data = await catalogService.createBus(req.body);
  res.status(201).json({ success: true, data });
}

export async function updateBus(req, res) {
  const data = await catalogService.updateBus(req.params.id, req.body);
  res.json({ success: true, data });
}

export async function deleteBus(req, res) {
  const data = await catalogService.deleteBus(req.params.id);
  res.json({ success: true, data });
}

export async function listRoutes(req, res) {
  const data = await catalogService.listRoutes({
    search: req.query.search,
    source: req.query.source,
    destination: req.query.destination,
  });
  res.json({ success: true, data });
}

export async function getRoute(req, res) {
  const data = await catalogService.getRoute(req.params.id);
  res.json({ success: true, data });
}

export async function createRoute(req, res) {
  const data = await catalogService.createRoute(req.body);
  res.status(201).json({ success: true, data });
}

export async function updateRoute(req, res) {
  const data = await catalogService.updateRoute(req.params.id, req.body);
  res.json({ success: true, data });
}

export async function deleteRoute(req, res) {
  const data = await catalogService.deleteRoute(req.params.id);
  res.json({ success: true, data });
}

export async function listSchedules(req, res) {
  const data = await catalogService.listSchedules({
    source: req.query.source,
    destination: req.query.destination,
    date: req.query.date,
    busId: req.query.busId,
    routeId: req.query.routeId,
    status: req.query.status,
  });
  res.json({ success: true, data });
}

export async function getSchedule(req, res) {
  const data = await catalogService.getSchedule(req.params.id);
  res.json({ success: true, data });
}

export async function getSeatAvailability(req, res) {
  const data = await catalogService.getSeatAvailability(req.params.id);
  res.json({ success: true, data });
}

export async function createSchedule(req, res) {
  const data = await catalogService.createSchedule(req.body);
  res.status(201).json({ success: true, data });
}

export async function updateSchedule(req, res) {
  const data = await catalogService.updateSchedule(req.params.id, req.body);
  res.json({ success: true, data });
}

export async function deleteSchedule(req, res) {
  const data = await catalogService.deleteSchedule(req.params.id);
  res.json({ success: true, data });
}

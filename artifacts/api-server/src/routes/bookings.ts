import { Router, type IRouter } from "express";
import { and, eq, gte, lte, or, sql } from "drizzle-orm";
import { db, carsTable, bookingsTable } from "@workspace/db";
import {
  ListCarsResponse,
  ListCarBookingsParams,
  ListCarBookingsResponse,
  CreateBookingParams,
  CreateBookingBody,
  DeleteBookingParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// GET /cars — list all cars with current booking status
router.get("/cars", async (req, res): Promise<void> => {
  const cars = await db.select().from(carsTable).orderBy(carsTable.id);
  const now = new Date();

  const carsWithStatus = await Promise.all(
    cars.map(async (car) => {
      // Find current active booking
      const currentBookings = await db
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.carId, car.id),
            lte(bookingsTable.startDateTime, now),
            gte(bookingsTable.endDateTime, now),
          ),
        )
        .limit(1);

      // Find next upcoming booking
      const upcomingBookings = await db
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.carId, car.id),
            gte(bookingsTable.startDateTime, now),
          ),
        )
        .orderBy(bookingsTable.startDateTime)
        .limit(1);

      const currentBooking = currentBookings[0] ?? null;
      const nextBooking = upcomingBookings[0] ?? null;

      return {
        id: car.id,
        name: car.name,
        description: car.description,
        color: car.color,
        currentUser: currentBooking ? currentBooking.userName : null,
        isAvailable: !currentBooking,
        nextBookingStart: nextBooking
          ? nextBooking.startDateTime.toISOString()
          : null,
      };
    }),
  );

  res.json(ListCarsResponse.parse(carsWithStatus));
});

// GET /cars/:carId/bookings — list bookings for a car
router.get("/cars/:carId/bookings", async (req, res): Promise<void> => {
  const params = ListCarBookingsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const car = await db
    .select()
    .from(carsTable)
    .where(eq(carsTable.id, params.data.carId))
    .limit(1);

  if (!car[0]) {
    res.status(404).json({ error: "Auto nicht gefunden" });
    return;
  }

  const now = new Date();
  // Return current and upcoming bookings sorted by start time
  const bookings = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.carId, params.data.carId),
        gte(bookingsTable.endDateTime, now),
      ),
    )
    .orderBy(bookingsTable.startDateTime);

  const mapped = bookings.map((b) => ({
    id: b.id,
    carId: b.carId,
    userName: b.userName,
    startDateTime: b.startDateTime.toISOString(),
    endDateTime: b.endDateTime.toISOString(),
    isRecurring: b.isRecurring,
    recurringDayOfWeek: b.recurringDayOfWeek ?? null,
    createdAt: b.createdAt.toISOString(),
  }));

  res.json(ListCarBookingsResponse.parse(mapped));
});

// POST /cars/:carId/bookings — create a booking
router.post("/cars/:carId/bookings", async (req, res): Promise<void> => {
  const params = CreateBookingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = CreateBookingBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const car = await db
    .select()
    .from(carsTable)
    .where(eq(carsTable.id, params.data.carId))
    .limit(1);

  if (!car[0]) {
    res.status(404).json({ error: "Auto nicht gefunden" });
    return;
  }

  const startDT = new Date(body.data.startDateTime);
  const endDT = new Date(body.data.endDateTime);

  if (isNaN(startDT.getTime()) || isNaN(endDT.getTime())) {
    res.status(400).json({ error: "Ungültige Datum/Uhrzeit-Angaben" });
    return;
  }

  if (endDT <= startDT) {
    res.status(400).json({ error: "Endzeitpunkt muss nach dem Startzeitpunkt liegen" });
    return;
  }

  // Check for overlapping bookings
  const overlapping = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.carId, params.data.carId),
        or(
          // New booking starts during an existing one
          and(
            lte(bookingsTable.startDateTime, startDT),
            gte(bookingsTable.endDateTime, startDT),
          ),
          // New booking ends during an existing one
          and(
            lte(bookingsTable.startDateTime, endDT),
            gte(bookingsTable.endDateTime, endDT),
          ),
          // New booking completely contains an existing one
          and(
            gte(bookingsTable.startDateTime, startDT),
            lte(bookingsTable.endDateTime, endDT),
          ),
        ),
      ),
    )
    .limit(1);

  if (overlapping.length > 0) {
    const conflict = overlapping[0]!;
    res.status(400).json({
      error: `Zeitraum überschneidet sich mit einer Buchung von ${conflict.userName}`,
    });
    return;
  }

  const [booking] = await db
    .insert(bookingsTable)
    .values({
      carId: params.data.carId,
      userName: body.data.userName,
      startDateTime: startDT,
      endDateTime: endDT,
      isRecurring: body.data.isRecurring ?? false,
      recurringDayOfWeek: body.data.recurringDayOfWeek ?? null,
    })
    .returning();

  // If recurring, create the next 8 weekly instances
  if (body.data.isRecurring && booking) {
    const extras = [];
    for (let week = 1; week <= 8; week++) {
      const newStart = new Date(startDT);
      newStart.setDate(newStart.getDate() + 7 * week);
      const newEnd = new Date(endDT);
      newEnd.setDate(newEnd.getDate() + 7 * week);
      extras.push({
        carId: params.data.carId,
        userName: body.data.userName,
        startDateTime: newStart,
        endDateTime: newEnd,
        isRecurring: true,
        recurringDayOfWeek: body.data.recurringDayOfWeek ?? null,
      });
    }
    // Insert non-overlapping recurring instances
    for (const extra of extras) {
      const overlaps = await db
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.carId, params.data.carId),
            or(
              and(
                lte(bookingsTable.startDateTime, extra.startDateTime),
                gte(bookingsTable.endDateTime, extra.startDateTime),
              ),
              and(
                lte(bookingsTable.startDateTime, extra.endDateTime),
                gte(bookingsTable.endDateTime, extra.endDateTime),
              ),
              and(
                gte(bookingsTable.startDateTime, extra.startDateTime),
                lte(bookingsTable.endDateTime, extra.endDateTime),
              ),
            ),
          ),
        )
        .limit(1);
      if (overlaps.length === 0) {
        await db.insert(bookingsTable).values(extra);
      }
    }
  }

  res.status(201).json({
    id: booking!.id,
    carId: booking!.carId,
    userName: booking!.userName,
    startDateTime: booking!.startDateTime.toISOString(),
    endDateTime: booking!.endDateTime.toISOString(),
    isRecurring: booking!.isRecurring,
    recurringDayOfWeek: booking!.recurringDayOfWeek ?? null,
    createdAt: booking!.createdAt.toISOString(),
  });
});

// DELETE /bookings/:bookingId — delete a booking
router.delete("/bookings/:bookingId", async (req, res): Promise<void> => {
  const params = DeleteBookingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(bookingsTable)
    .where(eq(bookingsTable.id, params.data.bookingId))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Buchung nicht gefunden" });
    return;
  }

  res.sendStatus(204);
});

export default router;

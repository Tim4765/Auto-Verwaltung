import { Router, type IRouter } from "express";
import { and, eq, gte, lte, or } from "drizzle-orm";
import { db, carsTable, bookingsTable } from "@workspace/db";
import {
  ListCarsResponse,
  ListCarBookingsParams,
  ListCarBookingsResponse,
  CreateBookingParams,
  CreateBookingBody,
  DeleteBookingParams,
  CreateCarBody,
  UpdateCarParams,
  UpdateCarBody,
  DeleteCarParams,
  GetDashboardQueryParams,
  GetDashboardResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

// ─── CARS ─────────────────────────────────────────────────────────────────────

// GET /cars — all cars with current booking status
router.get("/cars", async (req, res): Promise<void> => {
  const cars = await db.select().from(carsTable).orderBy(carsTable.id);
  const now = new Date();

  const carsWithStatus = await Promise.all(
    cars.map(async (car) => {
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

// POST /cars — create a new car
router.post("/cars", async (req, res): Promise<void> => {
  const body = CreateCarBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [car] = await db
    .insert(carsTable)
    .values({
      name: body.data.name,
      description: body.data.description,
      color: body.data.color,
    })
    .returning();

  res.status(201).json(car);
});

// PATCH /cars/:carId — update a car
router.patch("/cars/:carId", async (req, res): Promise<void> => {
  const params = UpdateCarParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateCarBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const updateData: Record<string, string> = {};
  if (body.data.name != null) updateData.name = body.data.name;
  if (body.data.description != null) updateData.description = body.data.description;
  if (body.data.color != null) updateData.color = body.data.color;

  const [updated] = await db
    .update(carsTable)
    .set(updateData)
    .where(eq(carsTable.id, params.data.carId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Auto nicht gefunden" });
    return;
  }

  res.json(updated);
});

// DELETE /cars/:carId — delete a car and its bookings
router.delete("/cars/:carId", async (req, res): Promise<void> => {
  const params = DeleteCarParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  // Delete all bookings for this car first
  await db
    .delete(bookingsTable)
    .where(eq(bookingsTable.carId, params.data.carId));

  const [deleted] = await db
    .delete(carsTable)
    .where(eq(carsTable.id, params.data.carId))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Auto nicht gefunden" });
    return;
  }

  res.sendStatus(204);
});

// ─── BOOKINGS ─────────────────────────────────────────────────────────────────

// GET /cars/:carId/bookings — list upcoming bookings for a car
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

// POST /cars/:carId/bookings — create a booking with overlap check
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
    res.status(400).json({ error: "Das Ende muss nach dem Start liegen" });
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
          and(lte(bookingsTable.startDateTime, startDT), gte(bookingsTable.endDateTime, startDT)),
          and(lte(bookingsTable.startDateTime, endDT), gte(bookingsTable.endDateTime, endDT)),
          and(gte(bookingsTable.startDateTime, startDT), lte(bookingsTable.endDateTime, endDT)),
        ),
      ),
    )
    .limit(1);

  if (overlapping.length > 0) {
    const conflict = overlapping[0]!;
    res.status(400).json({
      error: `Dieser Zeitraum ist schon von ${conflict.userName} gebucht.`,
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

  // Create 8 weekly recurring instances (skip overlaps silently)
  if (body.data.isRecurring && booking) {
    for (let week = 1; week <= 8; week++) {
      const newStart = new Date(startDT);
      newStart.setDate(newStart.getDate() + 7 * week);
      const newEnd = new Date(endDT);
      newEnd.setDate(newEnd.getDate() + 7 * week);

      const overlaps = await db
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.carId, params.data.carId),
            or(
              and(lte(bookingsTable.startDateTime, newStart), gte(bookingsTable.endDateTime, newStart)),
              and(lte(bookingsTable.startDateTime, newEnd), gte(bookingsTable.endDateTime, newEnd)),
              and(gte(bookingsTable.startDateTime, newStart), lte(bookingsTable.endDateTime, newEnd)),
            ),
          ),
        )
        .limit(1);

      if (overlaps.length === 0) {
        await db.insert(bookingsTable).values({
          carId: params.data.carId,
          userName: body.data.userName,
          startDateTime: newStart,
          endDateTime: newEnd,
          isRecurring: true,
          recurringDayOfWeek: body.data.recurringDayOfWeek ?? null,
        });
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

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

// GET /dashboard — timeline data for all cars for a given date
router.get("/dashboard", async (req, res): Promise<void> => {
  const query = GetDashboardQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const dateStr = query.data.date ?? new Date().toISOString().slice(0, 10);
  const dayStart = new Date(`${dateStr}T00:00:00`);
  const dayEnd = new Date(`${dateStr}T23:59:59`);

  const cars = await db.select().from(carsTable).orderBy(carsTable.id);
  const now = new Date();

  const carsTimeline = await Promise.all(
    cars.map(async (car) => {
      // Get all bookings that overlap with this day
      const bookings = await db
        .select()
        .from(bookingsTable)
        .where(
          and(
            eq(bookingsTable.carId, car.id),
            lte(bookingsTable.startDateTime, dayEnd),
            gte(bookingsTable.endDateTime, dayStart),
          ),
        )
        .orderBy(bookingsTable.startDateTime);

      // Find currently active booking
      const currentBooking = bookings.find(
        (b) => b.startDateTime <= now && b.endDateTime >= now,
      );

      const timelineBookings = bookings.map((b) => {
        const bStart = b.startDateTime < dayStart ? dayStart : b.startDateTime;
        const bEnd = b.endDateTime > dayEnd ? dayEnd : b.endDateTime;
        const startHour =
          bStart.getHours() + bStart.getMinutes() / 60;
        const endHour =
          bEnd.getHours() + bEnd.getMinutes() / 60;
        return {
          id: b.id,
          userName: b.userName,
          startDateTime: b.startDateTime.toISOString(),
          endDateTime: b.endDateTime.toISOString(),
          startHour,
          endHour,
          isRecurring: b.isRecurring,
        };
      });

      return {
        car: { id: car.id, name: car.name, description: car.description, color: car.color },
        bookings: timelineBookings,
        currentUser: currentBooking ? currentBooking.userName : null,
        isAvailable: !currentBooking,
      };
    }),
  );

  res.json(
    GetDashboardResponse.parse({
      date: dateStr,
      cars: carsTimeline,
    }),
  );
});

export default router;

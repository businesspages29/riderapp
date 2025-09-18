const Joi = require('joi');
const prisma = require('../config/client'); // Prisma client
const { getDistanceFromLatLonInKm } = require('../utils/distance');
// Validation schema
const driverSchema = Joi.object({
  name: Joi.string().min(3).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().pattern(/^[0-9]{10,15}$/).required(),
  vehicleNo: Joi.string().required(),
  location: Joi.object({
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
  }).required(),
});

const rideSchema = Joi.object({
  riderName: Joi.string().min(3).required(),
  pickup: Joi.object({
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
  }).required(),
  destination: Joi.object({
    latitude: Joi.number().required(),
    longitude: Joi.number().required(),
  }).required(),
});

exports.register = async (req, res) => {
  try {
    // Validate request body
    const { error, value } = driverSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { name, email, phone, vehicleNo, location } = value;

    // Check if email or phone already exists
    const existingDriver = await prisma.driver.findFirst({
      where: {
        OR: [
          { email },
          { phone },
        ],
      },
    });

    if (existingDriver) {
      return res.status(400).json({ error: 'Email or phone already exists' });
    }

    // Create driver
    const newDriver = await prisma.driver.create({
      data: {
        name,
        email,
        phone,
        vehicleNo,
        location,
      },
    });

    return res.status(201).json({
      message: 'Driver registered successfully',
      driver: newDriver,
    });

  } catch (err) {
    console.error('Driver registration error:', err.message);

    // Handle replica set error separately
    if (
      err.message.includes('MongoDB server to be run as a replica set') ||
      err.message.includes('transaction')
    ) {
      return res.status(500).json({
        error:
          'MongoDB must be running as a replica set to support this operation. See https://pris.ly/d/mongodb-replica-set',
      });
    }

    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.requestRide = async (req, res) => {
  try {
    // Validate input
    const { error, value } = rideSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { riderName, pickup, destination } = value;

    // Find all available drivers (simple approach: all drivers)
    const drivers = await prisma.driver.findMany();

    // Calculate distance and filter drivers within 5 km
    const nearbyDrivers = drivers
      .map((driver) => {
        const distance = getDistanceFromLatLonInKm(
          pickup.latitude,
          pickup.longitude,
          driver.location.latitude,
          driver.location.longitude
        );
        return { ...driver, distance };
      })
      .filter((driver) => driver.distance <= 5)
      .sort((a, b) => a.distance - b.distance); // nearest first

    if (nearbyDrivers.length === 0)
      return res.status(404).json({ error: 'No drivers available within 5 km' });

    const assignedDriver = nearbyDrivers[0];

    // Create ride with assigned driver
    const ride = await prisma.ride.create({
      data: {
        riderName,
        pickup,
        destination,
        driverId: assignedDriver.id,
        status: 'ASSIGNED',
      },
    });

    res.status(201).json({
      message: 'Ride requested successfully',
      ride,
      assignedDriver: {
        id: assignedDriver.id,
        name: assignedDriver.name,
        phone: assignedDriver.phone,
        vehicleNo: assignedDriver.vehicleNo,
        distance: assignedDriver.distance.toFixed(2) + ' km',
      },
    });
  } catch (err) {
    console.error('Ride request error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
};
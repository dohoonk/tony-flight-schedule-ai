import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import prisma from '../../config/database';
import { z } from 'zod';

const router = Router();

/**
 * Validation schema for updating student profile
 */
const updateStudentSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  trainingLevel: z.enum(['STUDENT_PILOT', 'PRIVATE_PILOT', 'INSTRUMENT_RATED']).optional(),
  phone: z.string().optional(),
});

/**
 * GET /api/students/profile
 * Get current student's profile
 */
router.get('/profile', authenticate, requireRole('student'), async (req: Request, res: Response) => {
  try {
    // Get studentId from User record
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { studentId: true },
    });

    if (!user || !user.studentId) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Student profile not found',
      });
      return;
    }

    const student = await prisma.student.findUnique({
      where: { id: user.studentId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        trainingLevel: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!student) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Student not found',
      });
      return;
    }

    res.json(student);
  } catch (error) {
    console.error('Error fetching student profile:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch student profile',
    });
  }
});

/**
 * PUT /api/students/profile
 * Update current student's profile
 */
router.put('/profile', authenticate, requireRole('student'), async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validated = updateStudentSchema.parse(req.body);

    // Get studentId from User record
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { studentId: true },
    });

    if (!user || !user.studentId) {
      res.status(404).json({
        error: 'Not Found',
        message: 'Student profile not found',
      });
      return;
    }

    // Build update data
    const updateData: any = {};
    if (validated.name !== undefined) {
      updateData.name = validated.name;
    }
    if (validated.trainingLevel !== undefined) {
      updateData.trainingLevel = validated.trainingLevel;
    }
    if (validated.phone !== undefined) {
      updateData.phone = validated.phone;
    }

    // Update student
    const updatedStudent = await prisma.student.update({
      where: { id: user.studentId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        trainingLevel: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json(updatedStudent);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'Validation Error',
        message: error.errors[0].message,
        errors: error.errors,
      });
      return;
    }

    console.error('Error updating student profile:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to update student profile',
    });
  }
});

export default router;


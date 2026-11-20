import { html, text } from '@/config/email-templates/email-update';
import {
  html as adminEmailUpdateHtml,
  text as adminEmailUpdateText,
} from '@/config/email-templates/admin-email-update';
import { sendMail } from '@/lib/server/mail';
import prisma from '@/prisma/index';

export const countUsers = async (startDate, endDate) => {
  const filterDate =
    startDate && endDate
      ? {
        AND: [
          { createdAt: { gte: new Date(startDate) } },
          { createdAt: { lte: new Date(endDate) } },
        ],
      }
      : {};
  return await prisma.user.count({
    where: { ...filterDate, deletedAt: null },
  });
};

export const countVerifiedUsers = async (startDate, endDate) => {
  const filterDate =
    startDate && endDate
      ? {
        AND: [
          { createdAt: { gte: new Date(startDate) } },
          { createdAt: { lte: new Date(endDate) } },
        ],
      }
      : {};
  return await prisma.user.count({
    where: {
      ...filterDate,
      deletedAt: null,
      NOT: { emailVerified: null },
    },
  });
};

export const deactivate = async (id) =>
  await prisma.user.update({
    data: { deletedAt: new Date() },
    where: { id },
  });

export const reactivate = async (id) =>
  await prisma.user.update({
    data: { deletedAt: null },
    where: { id },
  });

export const getGuardianInformation = async (id) =>
  await prisma.guardianInformation.findUnique({
    select: {
      primaryGuardianName: true,
      primaryGuardianOccupation: true,
      primaryGuardianType: true,
      primaryGuardianProfile: true,
      secondaryGuardianName: true,
      secondaryGuardianOccupation: true,
      secondaryGuardianType: true,
      secondaryGuardianProfile: true,
      mobileNumber: true,
      telephoneNumber: true,
      anotherEmail: true,
      address1: true,
      address2: true,
    },
    where: { userId: id },
  });

export const getUser = async (id) =>
  await prisma.user.findUnique({
    select: {
      email: true,
      name: true,
      userCode: true,
      guardianInformation: {
        select: {
          primaryGuardianName: true,
          secondaryGuardianName: true,
          address1: true,
          address2: true,
          mobileNumber: true,
          telephoneNumber: true,
        },
      },
    },
    where: { id },
  });

export const getUserByEmail = async (email) =>
  await prisma.user.findUnique({
    select: {
      id: true,
      email: true,
      name: true,
      userCode: true,
    },
    where: { email },
  });

export const getUsers = async () =>
  await prisma.user.findMany({
    orderBy: [{ createdAt: 'desc' }],
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      userType: true,
      createdAt: true,
      deletedAt: true,
    }
  });

export const updateEmail = async (id, email, previousEmail) => {
  await prisma.user.update({
    data: {
      email,
      emailVerified: null,
    },
    where: { id },
  });
  await sendMail({
    html: html({ email }),
    subject: `[Living Pupil Homeschool] Email address updated`,
    text: text({ email }),
    to: [email, previousEmail],
  });
};

export const updateEmailAsAdmin = async (id, newEmail, updatedByEmail) => {
  const email = (newEmail || '').trim().toLowerCase();

  if (!email) {
    throw new Error('Email address is required');
  }

  const user = await prisma.user.findUnique({
    select: { id: true, name: true, email: true },
    where: { id },
  });

  if (!user) {
    throw new Error('User not found');
  }

  const previousEmail = user.email;

  if (previousEmail && previousEmail.toLowerCase() === email) {
    throw new Error('The new email address is the same as the current one');
  }

  const emailOwner = await prisma.user.findUnique({
    select: { id: true },
    where: { email },
  });

  if (emailOwner && emailOwner.id !== id) {
    throw new Error('Email address is already used by another account');
  }

  const conflictingPayment = await prisma.customerPayment.findUnique({
    select: { customerId: true },
    where: { email },
  });

  if (conflictingPayment && conflictingPayment.customerId !== id) {
    throw new Error(
      'Email address is already linked to another payment account'
    );
  }

  // members.email and members.inviter are foreign keys on users.email declared
  // with ON UPDATE CASCADE, so workspace memberships follow the rename by
  // themselves. Everything else that copies the address is updated here.
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      data: { email, emailVerified: null },
      where: { id },
    });

    await tx.customerPayment.updateMany({
      data: { email },
      where: { customerId: id },
    });

    if (previousEmail) {
      await tx.verificationToken.deleteMany({
        where: { identifier: previousEmail },
      });
    }

    // Sessions are keyed on the user id, so they would otherwise stay signed in
    // under the old address until they expire.
    await tx.session.deleteMany({ where: { userId: id } });
  });

  console.log(
    `[admin] email for user ${id} changed from ${previousEmail} to ${email} by ${updatedByEmail}`
  );

  const recipients = [email, previousEmail].filter(Boolean);

  try {
    await sendMail({
      html: adminEmailUpdateHtml({
        email,
        previousEmail,
        name: user.name,
      }),
      subject: `[Living Pupil Homeschool] Email address updated`,
      text: adminEmailUpdateText({
        email,
        previousEmail,
        name: user.name,
      }),
      to: recipients,
    });
  } catch (error) {
    console.error('Error sending admin email update notification:', error);
  }

  return { id, email, previousEmail };
};

export const updateGuardianInformation = async (id, guardianInformation) =>
  await prisma.guardianInformation.upsert({
    create: { userId: id, ...guardianInformation },
    update: guardianInformation,
    where: { userId: id },
  });

export const updateName = async (id, name) =>
  await prisma.user.update({
    data: { name },
    where: { id },
  });

// Student Import Service Functions

export const getUserWithGuardianInfo = async (email) =>
  await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      userCode: true,
      emailVerified: true,
      guardianInformation: true,
    },
  });

export const createGuardianUser = async (email, name) =>
  await prisma.user.create({
    data: {
      email,
      name,
      emailVerified: null,
    },
    select: {
      id: true,
      email: true,
      name: true,
      userCode: true,
    },
  });

export const createGuardianInformation = async (userId, guardianData) =>
  await prisma.guardianInformation.create({
    data: {
      userId,
      primaryGuardianName: guardianData.primaryGuardianName || null,
      primaryGuardianOccupation: guardianData.primaryGuardianOccupation || null,
      primaryGuardianType: guardianData.primaryGuardianType || null,
      primaryGuardianProfile: guardianData.primaryGuardianProfile || null,
      secondaryGuardianName: guardianData.secondaryGuardianName || null,
      secondaryGuardianOccupation: guardianData.secondaryGuardianOccupation || null,
      secondaryGuardianType: guardianData.secondaryGuardianType || null,
      secondaryGuardianProfile: guardianData.secondaryGuardianProfile || null,
      mobileNumber: guardianData.mobileNumber || null,
      telephoneNumber: guardianData.telephoneNumber || null,
      anotherEmail: guardianData.anotherEmail || null,
      address1: guardianData.address1 || null,
      address2: guardianData.address2 || null,
    },
  });

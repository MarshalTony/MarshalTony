-- Automatic sign-out after inactivity (minutes; 0 = off)
ALTER TABLE "SchoolSetting" ADD COLUMN "idleTimeoutMinutes" INTEGER NOT NULL DEFAULT 5;

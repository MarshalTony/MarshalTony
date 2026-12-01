-- CreateTable
CREATE TABLE "StaffIdCard" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "firstIssuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastIssuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "timesIssued" INTEGER NOT NULL DEFAULT 0,
    "validUntil" DATE,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "cancelNote" TEXT,
    "verifiedCount" INTEGER NOT NULL DEFAULT 0,
    "lastVerifiedAt" TIMESTAMP(3),

    CONSTRAINT "StaffIdCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffIdCard_token_key" ON "StaffIdCard"("token");

-- CreateIndex
CREATE INDEX "StaffIdCard_staffId_idx" ON "StaffIdCard"("staffId");

-- AddForeignKey
ALTER TABLE "StaffIdCard" ADD CONSTRAINT "StaffIdCard_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;


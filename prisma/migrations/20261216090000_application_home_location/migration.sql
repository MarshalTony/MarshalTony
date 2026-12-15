-- AlterTable
ALTER TABLE "AdmissionApplication" ADD COLUMN     "homeCountry" TEXT DEFAULT 'Uganda',
ADD COLUMN     "homeCounty" TEXT,
ADD COLUMN     "homeDistrict" TEXT,
ADD COLUMN     "homeParish" TEXT,
ADD COLUMN     "homeSubCounty" TEXT,
ADD COLUMN     "homeVillage" TEXT,
ADD COLUMN     "homeVillageId" INTEGER;


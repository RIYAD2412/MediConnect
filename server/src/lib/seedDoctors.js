
const seedDoctors = require('../../../json/doctors.json');
const { updateData } = require('./jsonStore');

async function seedDefaultDoctors() {
  await updateData(data => {
    data.users ||= [];
    data.doctorProfiles ||= [];

    for (const doctor of seedDoctors) {
      let user = data.users.find(item => item.id === doctor.id);

      if (!user) {
        user = {
          id: doctor.id,
          email: doctor.email,
          name: doctor.name,
          phone: null,
          role: 'DOCTOR',
          isActive: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: new Date().toISOString()
        };

        data.users.push(user);
      }

      const exists = data.doctorProfiles.some(
        profile => profile.userId === doctor.id
      );

      if (!exists) {
        data.doctorProfiles.push({
          id: `profile-${doctor.id}`,
          userId: doctor.id,
          specialization: doctor.specialization,
          qualifications: doctor.qualifications,
          experienceYears: doctor.experienceYears,
          consultationFee: doctor.consultationFee,
          rating: doctor.rating,
          reviewCount: doctor.reviewCount,
          bio: doctor.bio,
          hospital: doctor.hospital,
          clinicAddress: doctor.clinicAddress,
          verified: true,
          imageUrl: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: new Date().toISOString()
        });
      }
    }
  });
}

module.exports = seedDefaultDoctors;

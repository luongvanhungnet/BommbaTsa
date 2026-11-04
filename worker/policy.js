export const canAdmin = ({ accessVerified, subject, aal, staff }) =>
  Boolean(
    accessVerified &&
    subject &&
    aal === "aal2" &&
    staff?.user_id === subject &&
    staff.active === 1 &&
    staff.role === "admin",
  );

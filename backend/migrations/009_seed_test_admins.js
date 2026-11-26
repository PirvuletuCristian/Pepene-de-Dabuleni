export const shorthands = undefined;

export const up = (pgm) => {
  // Test admins for trying out location ownership: admin1 / admin, admin2 / admin
  // Regular 'admin' role: can create locations, edit/delete only their own.
  pgm.sql(`
    INSERT INTO admin_users (username, password_hash, role)
    VALUES
      ('admin1', '$2b$10$01Nsm.AhHZz.ljF1SaMz2OcrmwzP5gU5242ZfM7uAuAsOnlztgoFq', 'admin'),
      ('admin2', '$2b$10$01Nsm.AhHZz.ljF1SaMz2OcrmwzP5gU5242ZfM7uAuAsOnlztgoFq', 'admin')
    ON CONFLICT (username) DO NOTHING;
  `);
};

export const down = (pgm) => {
  pgm.sql("DELETE FROM admin_users WHERE username IN ('admin1', 'admin2');");
};

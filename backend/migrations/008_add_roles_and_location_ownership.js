export const shorthands = undefined;

export const up = (pgm) => {
  // Roles: 'maintainer' has full access, 'admin' manages only their own locations
  pgm.addColumn('admin_users', {
    role: { type: 'varchar(20)', notNull: true, default: 'admin' },
  });
  pgm.addConstraint('admin_users', 'admin_users_role_check', "CHECK (role IN ('maintainer', 'admin'))");

  // The existing seeded 'admin' account becomes the maintainer
  pgm.sql("UPDATE admin_users SET role = 'maintainer' WHERE username = 'admin';");

  // Location ownership
  pgm.addColumn('producers', {
    created_by: {
      type: 'integer',
      references: 'admin_users',
      onDelete: 'SET NULL',
    },
  });
  pgm.createIndex('producers', 'created_by');

  // Existing locations belong to the maintainer
  pgm.sql(`
    UPDATE producers
    SET created_by = (SELECT id FROM admin_users WHERE role = 'maintainer' ORDER BY id LIMIT 1)
    WHERE created_by IS NULL;
  `);
};

export const down = (pgm) => {
  pgm.dropIndex('producers', 'created_by');
  pgm.dropColumn('producers', 'created_by');
  pgm.dropConstraint('admin_users', 'admin_users_role_check');
  pgm.dropColumn('admin_users', 'role');
};

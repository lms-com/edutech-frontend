import { describe, it, expect } from 'vitest';
import { canAccessPortal, landingPortal, primaryRoleLabel, normalizeRoles } from '../utils/roles';

describe('Role utilities', () => {
  it('normalizes role names to uppercase safely', () => {
    expect(normalizeRoles(['learner', 'Instructor'])).toEqual(['LEARNER', 'INSTRUCTOR']);
    expect(normalizeRoles(undefined)).toEqual([]);
  });

  it('checks portal access permissions accurately', () => {
    expect(canAccessPortal(['LEARNER'], 'learner')).toBe(true);
    expect(canAccessPortal(['LEARNER'], 'instructor')).toBe(false);
    expect(canAccessPortal(['LEARNER'], 'admin')).toBe(false);
    expect(canAccessPortal(['INSTRUCTOR'], 'instructor')).toBe(true);
    expect(canAccessPortal(['ADMIN'], 'admin')).toBe(true);
    expect(canAccessPortal(undefined, 'public_verify')).toBe(true);
  });

  it('picks landing portal based on highest role', () => {
    expect(landingPortal(['LEARNER', 'ADMIN'])).toBe('admin');
    expect(landingPortal(['LEARNER', 'INSTRUCTOR'])).toBe('instructor');
    expect(landingPortal(['LEARNER'])).toBe('learner');
  });

  it('maps primary role label in Vietnamese', () => {
    expect(primaryRoleLabel(['ADMIN'])).toBe('quản trị viên');
    expect(primaryRoleLabel(['INSTRUCTOR'])).toBe('giảng viên');
    expect(primaryRoleLabel(['LEARNER'])).toBe('học viên');
    expect(primaryRoleLabel([])).toBe('người dùng');
  });
});

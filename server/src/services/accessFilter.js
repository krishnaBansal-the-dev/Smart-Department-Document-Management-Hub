import { categories } from '../config/categories.js';
import { id } from '../utils/errors.js';

export function canRead(user, doc) {
  if (!doc || doc.status === 'deleted') return false;
  if (user.role === 'Admin') return true;
  const category = categories.find((c) => c.id === doc.category);
  if (!category || category.sensitive) return false;
  if (user.role === 'Student')
    return (
      doc.status === 'published' &&
      doc.verified &&
      category.studentVisible &&
      doc.studentIds.includes(String(user._id))
    );
  if (user.role === 'Viewer') return doc.status === 'published' && category.group !== 'Students';
  return ['Faculty', 'Staff'].includes(user.role);
}
export function canEdit(user, doc) {
  return ['Admin', 'Faculty', 'Staff'].includes(user.role) && canRead(user, doc);
}
export function filterFor(user) {
  if (user.role === 'Admin') return { status: { $ne: 'deleted' } };
  if (user.role === 'Student')
    return {
      status: 'published',
      verified: true,
      category: { $in: ['internship', 'scholarship', 'project'] },
      studentIds: String(user._id),
    };
  if (user.role === 'Viewer')
    return {
      status: 'published',
      category: {
        $in: categories.filter((c) => !c.sensitive && c.group !== 'Students').map((c) => c.id),
      },
    };
  return { status: { $ne: 'deleted' }, category: { $nin: ['ufm', 'faculty-evaluation'] } };
}

import { afterEach, expect, it, vi } from 'vitest';
import enrollmentApi from '../api/enrollmentApi';
import axiosClient from '../api/axiosClient';

vi.mock('../api/axiosClient', () => ({ default: { get: vi.fn() } }));
afterEach(() => vi.clearAllMocks());

function mockTwoPages() {
  for (const [number, courseId] of ['first', 'last'].entries()) {
    vi.mocked(axiosClient.get).mockResolvedValueOnce({
      code: 200, data: { number, size: 100, totalPages: 2, totalElements: 101,
        content: [{ id: courseId, courseId, status: 'ACTIVE' }] },
    });
  }
}

it('includes enrollments from subsequent pages in My Learning', async () => {
  mockTwoPages();
  expect((await enrollmentApi.getAllMyEnrollments()).map(item => item.courseId)).toEqual(['first', 'last']);
  expect(axiosClient.get).toHaveBeenLastCalledWith(expect.any(String), { params: { size: 100, page: 1 } });
});

it('finds the enrollment for a later course when opening the classroom', async () => {
  mockTwoPages();
  expect((await enrollmentApi.findMyEnrollmentForCourse('last'))?.id).toBe('last');
});

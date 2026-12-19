import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { PaymentResultWrapper } from '../routes/RouteWrappers';
import orderApi from '../api/orderApi';

vi.mock('../api/orderApi', () => ({ default: { getOrderDetail: vi.fn() } }));
vi.mock('../components/payment/PaymentResultView', () => ({
  PaymentResultView: ({ courseId }: { courseId?: string }) => <div>Đã xác nhận {courseId}</div>,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function openResult() {
  render(<MemoryRouter initialEntries={['/payment/result?vnp_ResponseCode=00&vnp_TxnRef=order_demo_2']}>
    <PaymentResultWrapper />
  </MemoryRouter>);
}
const order = { id: 'order_demo', totalPrice: 100000, currencyCode: 'VND', createdAt: '',
  items: [{ id: 'line', courseId: 'course-B', courseName: 'B', instructorId: 'teacher', originalPrice: 100000, discountAmount: 0, finalPrice: 100000 }] };

it('keeps the order pending when the callback arrives before confirmation', async () => {
  vi.mocked(orderApi.getOrderDetail).mockResolvedValue({ ...order, status: 'PENDING' });
  openResult();
  await waitFor(() => expect(orderApi.getOrderDetail).toHaveBeenCalledWith('order_demo'));
  expect(screen.queryByText(/Đã xác nhận/)).toBeNull();
});
it('opens the course referenced by the paid order', async () => {
  vi.mocked(orderApi.getOrderDetail).mockResolvedValue({ ...order, status: 'PAID' });
  openResult();
  expect(await screen.findByText('Đã xác nhận course-B')).toBeTruthy();
});


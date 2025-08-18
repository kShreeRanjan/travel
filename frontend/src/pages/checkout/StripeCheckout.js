import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from 'react-query';
import { bookingsAPI } from '../../services/api';
import toast from 'react-hot-toast';

const LabeledInput = ({ label, ...props }) => (
  <div>
    <label className="block font-medium mb-1">{label}</label>
    <input {...props} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent" />
  </div>
);

const LoadingBar = ({ active }) => (
  <div className="w-full h-2 bg-gray-200 rounded">
    <div className={`h-2 bg-primary-500 rounded transition-all duration-500 ${active ? 'w-full' : 'w-0'}`} />
  </div>
);

const Spinner = () => (
  <div className="flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
  </div>
);

export default function StripeCheckout() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const { data: booking, isLoading, isError } = useQuery(
    ['booking', bookingId],
    () => bookingsAPI.getBookingById(bookingId),
    { enabled: !!bookingId }
  );

  const payMutation = useMutation(
    (payload) => bookingsAPI.payBooking(bookingId, payload),
    {
      onSuccess: () => {
        setProgress(100);
        toast.success('Payment successful!');
        setTimeout(() => {
          navigate(`/user/bookings?success=true&booking_id=${bookingId}`);
        }, 600);
      },
      onError: (err) => {
        setIsProcessing(false);
        toast.error(err?.response?.data?.message || 'Payment failed. Please try again.');
      }
    }
  );

  useEffect(() => {
    if (isProcessing) {
      setProgress(10);
      const t1 = setTimeout(() => setProgress(45), 400);
      const t2 = setTimeout(() => setProgress(80), 900);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [isProcessing]);

  const [card, setCard] = useState({
    name: '',
    number: '',
    expiry: '',
    cvc: ''
  });

  const errors = useMemo(() => {
    const e = {};
    if (!card.name.trim()) e.name = 'Name is required';
    if (!/^\d{16}$/.test(card.number.replace(/\s/g, ''))) e.number = 'Enter 16 digit card number';
    if (!/^(0[1-9]|1[0-2])\/(\d{2})$/.test(card.expiry)) e.expiry = 'MM/YY format';
    if (!/^\d{3,4}$/.test(card.cvc)) e.cvc = '3-4 digit CVC';
    return e;
  }, [card]);

  const isFormValid = Object.keys(errors).length === 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isFormValid) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    setIsProcessing(true);
    payMutation.mutate({
      paymentMethod: 'card',
      paymentDetails: {
        last4: card.number.slice(-4),
        brand: 'visa',
      }
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-white p-8 rounded-lg shadow">
          <div className="flex items-center space-x-3 mb-4">
            <Spinner />
            <span className="text-gray-700">Loading checkout…</span>
          </div>
          <LoadingBar active />
        </div>
      </div>
    );
  }

  if (isError || !booking) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-white p-8 rounded-lg shadow text-red-600">Failed to load booking.</div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Secure Checkout</h1>
        <p className="text-gray-600">Complete your payment for booking #{booking.bookingNumber}</p>
        <p className="text-xs text-gray-400 mt-1">Card processing via Stripe</p>
      </div>

      <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
        <div className="p-6 border-b">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-500">Amount</div>
              <div className="text-2xl font-semibold text-gray-900">₹{Number(booking.finalAmount).toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Status</div>
              <div className="text-sm font-medium capitalize">{booking.paymentStatus}</div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <LabeledInput
            label="Name on Card"
            type="text"
            value={card.name}
            onChange={(e) => setCard({ ...card, name: e.target.value })}
            placeholder="John Doe"
          />
          {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}

          <LabeledInput
            label="Card Number"
            type="text"
            inputMode="numeric"
            value={card.number}
            onChange={(e) => setCard({ ...card, number: e.target.value.replace(/\D/g, '').slice(0,16) })}
            placeholder="1234 5678 9012 3456"
          />
          {errors.number && <p className="text-sm text-red-600">{errors.number}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <LabeledInput
                label="Expiry (MM/YY)"
                type="text"
                value={card.expiry}
                onChange={(e) => setCard({ ...card, expiry: e.target.value.slice(0,5) })}
                placeholder="MM/YY"
              />
              {errors.expiry && <p className="text-sm text-red-600">{errors.expiry}</p>}
            </div>
            <div>
              <LabeledInput
                label="CVC"
                type="password"
                inputMode="numeric"
                value={card.cvc}
                onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, '').slice(0,4) })}
                placeholder="123"
              />
              {errors.cvc && <p className="text-sm text-red-600">{errors.cvc}</p>}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isProcessing}
              className={`btn-primary px-6 py-3 rounded text-white font-semibold inline-flex items-center ${isProcessing ? 'opacity-75 cursor-not-allowed' : ''}`}
            >
              {isProcessing ? (
                <span className="inline-flex items-center space-x-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing…</span>
                </span>
              ) : (
                'Pay Now'
              )}
            </button>
          </div>

          <div className="mt-4">
            <LoadingBar active={isProcessing} />
            <div className="text-sm text-gray-500 mt-1">{progress}%</div>
          </div>
        </form>
      </div>
    </div>
  );
}



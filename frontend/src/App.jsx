
import { useEffect, useRef, useState } from 'react';
import './App.css';

const PRODUCT_NAME = 'Urban Runner Sneakers';
const PRODUCT_PRICE = 2490;
const SHIPPING_FEE = 80;

const API_URL =
  'http://localhost/vivasoft-order-system/backend/api/create-order.php';

const PENDING_ORDER_STORAGE_KEY = 'stride_pending_order_v1';

const SIZES = ['39', '40', '41', '42', '43'];

const INITIAL_FORM = {
  customer_name: '',
  phone: '',
  email: '',
  delivery_address: '',
  city: 'Dhaka',
};

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));

    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');

    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20),
    ].join('-');
  }

  throw new Error(
    'Secure UUID generation is not supported by this browser.'
  );
}

function formatCurrency(amount) {
  return `৳${Number(amount).toLocaleString('en-BD', {
    maximumFractionDigits: 2,
  })}`;
}

function isValidPendingAttempt(attempt) {
  if (!attempt || typeof attempt !== 'object') return false;

  const validKey =
    typeof attempt.key === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
      attempt.key
    );

  const payload = attempt.payload;
  const savedForm = attempt.formData;

  return (
    validKey &&
    payload &&
    typeof payload === 'object' &&
    savedForm &&
    typeof savedForm === 'object' &&
    typeof payload.customer_name === 'string' &&
    typeof payload.phone === 'string' &&
    typeof payload.email === 'string' &&
    typeof payload.delivery_address === 'string' &&
    typeof payload.city === 'string' &&
    SIZES.includes(String(payload.shoe_size)) &&
    Number.isInteger(Number(payload.quantity)) &&
    Number(payload.quantity) >= 1 &&
    Number(payload.quantity) <= 10
  );
}

function App() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [orderPreview, setOrderPreview] = useState(null);
  const [pendingAttempt, setPendingAttempt] = useState(null);

  const isSubmittingRef = useRef(false);
  const pendingAttemptRef = useRef(null);

  const subtotal = PRODUCT_PRICE * quantity;
  const totalAmount = subtotal + SHIPPING_FEE;

  useEffect(() => {
    try {
      const savedAttempt = sessionStorage.getItem(
        PENDING_ORDER_STORAGE_KEY
      );

      if (!savedAttempt) return;

      const parsedAttempt = JSON.parse(savedAttempt);

      if (!isValidPendingAttempt(parsedAttempt)) {
        sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
        return;
      }

      pendingAttemptRef.current = parsedAttempt;
      setPendingAttempt(parsedAttempt);

      setFormData(parsedAttempt.formData);
      setSelectedSize(String(parsedAttempt.payload.shoe_size));
      setQuantity(Number(parsedAttempt.payload.quantity));

      setErrorMessage(
        'A previous order attempt is pending. Retry using the same order details to avoid creating a duplicate.'
      );
    } catch (error) {
      console.error('Could not restore pending order:', error);

      setErrorMessage(
        'Could not restore the previous checkout attempt. Please check browser storage before starting another order.'
      );
    }
  }, []);

  function updateField(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrorMessage('');
  }

  function savePendingAttempt(attempt) {
    // Save successfully before sending any request.
    sessionStorage.setItem(
      PENDING_ORDER_STORAGE_KEY,
      JSON.stringify(attempt)
    );

    pendingAttemptRef.current = attempt;
    setPendingAttempt(attempt);
  }

  function clearPendingAttempt() {
    try {
      sessionStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    } catch (error) {
      console.error('Could not clear pending order storage:', error);
    }

    pendingAttemptRef.current = null;
    setPendingAttempt(null);
  }

  function validateForm() {
    if (!selectedSize) {
      setErrorMessage('Please select a shoe size before checkout.');
      return false;
    }

    if (!formData.customer_name.trim()) {
      setErrorMessage('Please enter your full name.');
      return false;
    }

    if (!/^01[3-9]\d{8}$/.test(formData.phone.trim())) {
      setErrorMessage('Please enter a valid Bangladesh phone number.');
      return false;
    }

    if (
      formData.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
    ) {
      setErrorMessage('Please enter a valid email address.');
      return false;
    }

    if (!formData.delivery_address.trim()) {
      setErrorMessage('Please enter your delivery address.');
      return false;
    }

    if (!formData.city.trim()) {
      setErrorMessage('Please enter your city.');
      return false;
    }

    return true;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Synchronous protection against rapid double-clicks.
    if (isSubmittingRef.current) return;

    const existingAttempt = pendingAttemptRef.current;

    if (!existingAttempt && !validateForm()) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');

    let attempt = existingAttempt;

    try {
      if (!attempt) {
        const payload = {
          customer_name: formData.customer_name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          delivery_address: formData.delivery_address.trim(),
          city: formData.city.trim(),
          shoe_size: selectedSize,
          quantity,
        };

        attempt = {
          key: createIdempotencyKey(),
          payload,
          formData: { ...formData },
          createdAt: new Date().toISOString(),
        };

        // If storage fails, the request will not be sent.
        savePendingAttempt(attempt);
      }

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': attempt.key,
        },
        body: JSON.stringify(attempt.payload),
      });

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          'The server returned an unreadable response. Retry this same order.'
        );
      }

      if (!response.ok || !result.success || !result.order) {
        const message =
          result.message || 'Unable to process your order.';

        // Only clear attempts for definite input validation rejection.
        // Other responses may be uncertain: the server could have processed
        // the order before the response was interrupted.
        if (
          response.status === 400 ||
          response.status === 422
        ) {
          clearPendingAttempt();
        }

        setErrorMessage(message);
        return;
      }

      setOrderPreview({
        ...result.order,
        customer_name: attempt.payload.customer_name,
        phone: attempt.payload.phone,
        delivery_address: attempt.payload.delivery_address,
        city: attempt.payload.city,
        email: attempt.payload.email,
        payment_method: 'Cash on Delivery',
        idempotent_replay: result.idempotent_replay,
      });

      clearPendingAttempt();
    } catch (error) {
      console.error('Checkout request failed:', error);

      setErrorMessage(
        'We could not confirm the order because of a network, storage or server issue. Please retry the same order. Do not start a new order until the previous attempt is confirmed.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function startNewOrder() {
    if (isSubmittingRef.current) return;

    clearPendingAttempt();

    setErrorMessage('');
    setOrderPreview(null);
    setFormData(INITIAL_FORM);
    setSelectedSize('');
    setQuantity(1);
  }

  if (orderPreview) {
    return (
      <div className="success-page">
        <div className="success-card">
          <div className="success-icon">✓</div>

          <p className="eyebrow">ORDER CONFIRMED</p>
          <h1>Thank you for your order!</h1>

          <p className="success-message">
            Your order has been received successfully.
            Keep your order number for future reference.
          </p>

          <div className="success-details">
            <div>
              <span>Order number</span>
              <strong>{orderPreview.order_number}</strong>
            </div>

            <div>
              <span>Customer</span>
              <strong>{orderPreview.customer_name}</strong>
            </div>

            <div>
              <span>Product</span>
              <strong>{orderPreview.product_name}</strong>
            </div>

            <div>
              <span>Size / Quantity</span>
              <strong>
                {orderPreview.shoe_size} / {orderPreview.quantity}
              </strong>
            </div>

            <div>
              <span>Delivery address</span>
              <strong>
                {orderPreview.delivery_address}, {orderPreview.city}
              </strong>
            </div>

            <div>
              <span>Payment</span>
              <strong>Cash on Delivery</strong>
            </div>

            <div>
              <span>Order status</span>
              <strong>{orderPreview.status}</strong>
            </div>

            <div>
              <span>Total amount</span>
              <strong>{formatCurrency(orderPreview.total_amount)}</strong>
            </div>
          </div>

          <button
            className="primary-button"
            type="button"
            onClick={startNewOrder}
          >
            Place another order <span>→</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="Stride home">
            <span className="brand-mark">S</span>
            <span>Stride<span className="brand-dot">.</span></span>
          </a>

          <nav className="header-nav" aria-label="Main navigation">
            <span>New Arrivals</span>
            <span>Our Collection</span>
            <span>Why Stride</span>
          </nav>

          <div className="header-note">
            <span className="secure-icon">✓</span>
            SECURE CHECKOUT
          </div>
        </div>
      </header>

      <main className="page-content">
        <section className="intro">
          <p className="eyebrow">A BETTER WAY TO MOVE</p>
          <h1>Make every step <span>count.</span></h1>
          <p className="intro-copy">
            Your next favourite pair is just a few steps away.
            Complete your order with confidence.
          </p>
        </section>

        <div className="checkout-layout">
          <section className="product-card">
            <div className="product-image-wrap">
              <span className="product-tag">BEST SELLER</span>

              {!imageError ? (
                <img
                  className="product-image"
                  src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=1000&q=85"
                  alt="Red athletic sneaker"
                  loading="eager"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="image-fallback">
                  <span>👟</span>
                  <strong>Urban Runner</strong>
                  <p>Product image is temporarily unavailable.</p>
                </div>
              )}
            </div>

            <div className="product-info">
              <div className="product-category">PERFORMANCE / EVERYDAY</div>
              <h2>{PRODUCT_NAME}</h2>

              <p className="product-description">
                Designed for everyday comfort, effortless movement,
                and a clean modern look. Your everyday essential.
              </p>

              <div className="product-rating">
                <span className="product-highlight-dot" />
                Lightweight comfort · Everyday style
              </div>

              <div className="product-price-row">
                <div>
                  <div className="current-price">
                    {formatCurrency(PRODUCT_PRICE)}
                  </div>
                  <div className="price-note">Inclusive of product price</div>
                </div>

                <div className="stock-indicator">
                  <span className="stock-dot" />
                  In stock
                </div>
              </div>

              <div className="product-option">
                <div className="option-heading">
                  <span>Select shoe size</span>
                  <span className="option-hint">EU sizing</span>
                </div>

                <div className="size-options">
                  {SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`size-button ${
                        selectedSize === size ? 'selected' : ''
                      }`}
                      disabled={Boolean(pendingAttempt) || isSubmitting}
                      aria-pressed={selectedSize === size}
                      onClick={() => {
                        setSelectedSize(size);
                        setErrorMessage('');
                      }}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <p className="size-hint">
                  Choose your preferred shoe size.
                </p>
              </div>

              <div className="quantity-control">
                <span>Quantity</span>

                <div className="quantity-picker">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={
                      quantity <= 1 ||
                      Boolean(pendingAttempt) ||
                      isSubmitting
                    }
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                  >
                    −
                  </button>

                  <strong>{quantity}</strong>

                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={
                      quantity >= 10 ||
                      Boolean(pendingAttempt) ||
                      isSubmitting
                    }
                    onClick={() =>
                      setQuantity((value) => Math.min(10, value + 1))
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="product-benefits">
              <div>
                <span className="benefit-icon">✓</span>
                <span>Quality build</span>
              </div>
              <div>
                <span className="benefit-icon">↗</span>
                <span>Easy ordering</span>
              </div>
              <div>
                <span className="benefit-icon">৳</span>
                <span>Cash on delivery</span>
              </div>
            </div>
          </section>

          <section className="checkout-card">
            <div className="checkout-heading">
              <div>
                <p className="eyebrow">ALMOST THERE</p>
                <h2>Delivery details</h2>
                <p className="checkout-subtitle">
                  Where should we deliver your order?
                </p>
              </div>

              <span className="step-number">STEP 01 / 01</span>
            </div>

            {pendingAttempt && (
              <div className="pending-notice" role="status">
                A previous checkout attempt is pending. Your details are
                locked so the same order can be safely retried.
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="customer_name">Full name</label>
                <input
                  id="customer_name"
                  name="customer_name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  maxLength="150"
                  value={formData.customer_name}
                  onChange={updateField}
                  disabled={Boolean(pendingAttempt) || isSubmitting}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="phone">Phone number</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="01XXXXXXXXX"
                    maxLength="11"
                    value={formData.phone}
                    onChange={updateField}
                    disabled={Boolean(pendingAttempt) || isSubmitting}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="email">
                    Email <span className="optional">(Optional)</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={updateField}
                    disabled={Boolean(pendingAttempt) || isSubmitting}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="delivery_address">Delivery address</label>
                <textarea
                  id="delivery_address"
                  name="delivery_address"
                  autoComplete="street-address"
                  placeholder="House, road, area and nearby landmark"
                  maxLength="2000"
                  value={formData.delivery_address}
                  onChange={updateField}
                  disabled={Boolean(pendingAttempt) || isSubmitting}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="city">City</label>
                <input
                  id="city"
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  placeholder="Enter your city"
                  maxLength="80"
                  value={formData.city}
                  onChange={updateField}
                  disabled={Boolean(pendingAttempt) || isSubmitting}
                  required
                />
              </div>

              <div className="summary">
                <div className="summary-heading">
                  <h3>Order summary</h3>
                  <span>YOUR ORDER</span>
                </div>

                <div className="summary-line">
                  <span>{PRODUCT_NAME} × {quantity}</span>
                  <strong>{formatCurrency(subtotal)}</strong>
                </div>

                <div className="summary-line">
                  <span>Delivery charge</span>
                  <strong>{formatCurrency(SHIPPING_FEE)}</strong>
                </div>

                <div className="summary-total">
                  <span>Total payable</span>
                  <strong>{formatCurrency(totalAmount)}</strong>
                </div>

                <div className="payment-note">
                  <span className="payment-icon">✓</span>
                  Cash on Delivery
                </div>
              </div>

              {errorMessage && (
                <div className="error-message" role="alert">
                  {errorMessage}
                </div>
              )}

              <button
                className="primary-button"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? 'Processing your order...'
                  : pendingAttempt
                    ? 'Retry same order'
                    : 'Place my order'}
                <span>→</span>
              </button>

              {pendingAttempt && (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    const confirmed = window.confirm(
                      'Starting a new order will abandon this retry attempt. If the previous request was already processed, a new order may be created. Continue?'
                    );

                    if (confirmed) startNewOrder();
                  }}
                  disabled={isSubmitting}
                >
                  Abandon retry and start a new order
                </button>
              )}

              <p className="form-footnote">
                <span>✓ Secure checkout</span> · Your order is protected
                against accidental duplicate submissions.
              </p>
            </form>
          </section>
        </div>

        <footer className="site-footer">
          <span>© 2026 Stride. All rights reserved.</span>
          <span>Made for comfort. Designed for movement.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;

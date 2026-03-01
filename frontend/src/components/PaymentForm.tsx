import { useState, useEffect } from 'react';

export interface PaymentInfo {
  paymentMethod: 'pay-now' | 'pay-later';
  cardholderName: string;
  cardNumber: string;
  expirationDate: string;
  cvv: string;
  billingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  saveCard: boolean;
  sameAsTraveler: boolean;
}

interface PaymentFormProps {
  onValidationChange: (isValid: boolean) => void;
  onDataChange: (payment: PaymentInfo) => void;
  initialData?: Partial<PaymentInfo>;
}

interface ValidationErrors {
  cardholderName?: string;
  cardNumber?: string;
  expirationDate?: string;
  cvv?: string;
  street?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}

type CardType = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown';

export default function PaymentForm({
  onValidationChange,
  onDataChange,
  initialData,
}: PaymentFormProps) {
  const [paymentData, setPaymentData] = useState<PaymentInfo>({
    paymentMethod: initialData?.paymentMethod || 'pay-now',
    cardholderName: initialData?.cardholderName || '',
    cardNumber: initialData?.cardNumber || '',
    expirationDate: initialData?.expirationDate || '',
    cvv: initialData?.cvv || '',
    billingAddress: initialData?.billingAddress || {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'US',
    },
    saveCard: initialData?.saveCard || false,
    sameAsTraveler: initialData?.sameAsTraveler || false,
  });

  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set());
  const [cardType, setCardType] = useState<CardType>('unknown');

  // Luhn algorithm for card validation
  const validateCardNumber = (cardNumber: string): boolean => {
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;

    let sum = 0;
    let isEven = false;

    for (let i = digits.length - 1; i >= 0; i--) {
      let digit = parseInt(digits[i], 10);

      if (isEven) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }

      sum += digit;
      isEven = !isEven;
    }

    return sum % 10 === 0;
  };

  // Detect card type
  const detectCardType = (cardNumber: string): CardType => {
    const digits = cardNumber.replace(/\D/g, '');

    if (/^4/.test(digits)) return 'visa';
    if (/^5[1-5]/.test(digits)) return 'mastercard';
    if (/^3[47]/.test(digits)) return 'amex';
    if (/^6(?:011|5)/.test(digits)) return 'discover';

    return 'unknown';
  };

  // Format card number with spaces
  const formatCardNumber = (value: string): string => {
    const digits = value.replace(/\D/g, '');
    const type = detectCardType(digits);

    if (type === 'amex') {
      // Amex: 4-6-5 format
      return digits
        .slice(0, 15)
        .replace(/(\d{4})(\d{0,6})(\d{0,5})/, (_, p1, p2, p3) =>
          [p1, p2, p3].filter(Boolean).join(' ')
        );
    } else {
      // Others: 4-4-4-4 format
      return digits
        .slice(0, 16)
        .replace(/(\d{4})/g, '$1 ')
        .trim();
    }
  };

  // Format expiration date
  const formatExpirationDate = (value: string): string => {
    const digits = value.replace(/\D/g, '');
    if (digits.length >= 2) {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
    }
    return digits;
  };

  // Validate field
  const validateField = (field: keyof PaymentInfo | string, value: any): string | undefined => {
    switch (field) {
      case 'cardholderName':
        if (!value.trim()) return 'Cardholder name is required';
        if (value.trim().length < 3) return 'Name must be at least 3 characters';
        break;

      case 'cardNumber':
        const digits = value.replace(/\D/g, '');
        if (!digits) return 'Card number is required';
        if (!validateCardNumber(digits)) return 'Invalid card number';
        break;

      case 'expirationDate':
        if (!value) return 'Expiration date is required';
        const [month, year] = value.split('/');
        if (!month || !year) return 'Invalid format (MM/YY)';
        const monthNum = parseInt(month, 10);
        if (monthNum < 1 || monthNum > 12) return 'Invalid month';
        
        const currentDate = new Date();
        const currentYear = currentDate.getFullYear() % 100;
        const currentMonth = currentDate.getMonth() + 1;
        const yearNum = parseInt(year, 10);
        
        if (yearNum < currentYear || (yearNum === currentYear && monthNum < currentMonth)) {
          return 'Card has expired';
        }
        break;

      case 'cvv':
        const cvvDigits = value.replace(/\D/g, '');
        if (!cvvDigits) return 'CVV is required';
        const expectedLength = cardType === 'amex' ? 4 : 3;
        if (cvvDigits.length !== expectedLength) {
          return `CVV must be ${expectedLength} digits`;
        }
        break;

      case 'street':
        if (!paymentData.sameAsTraveler && !value.trim()) return 'Street address is required';
        break;

      case 'city':
        if (!paymentData.sameAsTraveler && !value.trim()) return 'City is required';
        break;

      case 'state':
        if (!paymentData.sameAsTraveler && !value.trim()) return 'State is required';
        break;

      case 'zipCode':
        if (!paymentData.sameAsTraveler && !value.trim()) return 'ZIP code is required';
        if (!paymentData.sameAsTraveler && !/^\d{5}(-\d{4})?$/.test(value)) {
          return 'Invalid ZIP code';
        }
        break;

      case 'country':
        if (!paymentData.sameAsTraveler && !value.trim()) return 'Country is required';
        break;
    }

    return undefined;
  };

  // Validate all fields
  const validateAllFields = (): boolean => {
    // Early return for Pay Later - no card validation needed
    if (paymentData.paymentMethod === 'pay-later') {
      setValidationErrors({});
      return true;
    }

    const errors: ValidationErrors = {};
    let isValid = true;

    const cardholderNameError = validateField('cardholderName', paymentData.cardholderName);
    if (cardholderNameError) {
      errors.cardholderName = cardholderNameError;
      isValid = false;
    }

    const cardNumberError = validateField('cardNumber', paymentData.cardNumber);
    if (cardNumberError) {
      errors.cardNumber = cardNumberError;
      isValid = false;
    }

    const expirationDateError = validateField('expirationDate', paymentData.expirationDate);
    if (expirationDateError) {
      errors.expirationDate = expirationDateError;
      isValid = false;
    }

    const cvvError = validateField('cvv', paymentData.cvv);
    if (cvvError) {
      errors.cvv = cvvError;
      isValid = false;
    }

    if (!paymentData.sameAsTraveler) {
      const streetError = validateField('street', paymentData.billingAddress.street);
      if (streetError) {
        errors.street = streetError;
        isValid = false;
      }

      const cityError = validateField('city', paymentData.billingAddress.city);
      if (cityError) {
        errors.city = cityError;
        isValid = false;
      }

      const stateError = validateField('state', paymentData.billingAddress.state);
      if (stateError) {
        errors.state = stateError;
        isValid = false;
      }

      const zipCodeError = validateField('zipCode', paymentData.billingAddress.zipCode);
      if (zipCodeError) {
        errors.zipCode = zipCodeError;
        isValid = false;
      }

      const countryError = validateField('country', paymentData.billingAddress.country);
      if (countryError) {
        errors.country = countryError;
        isValid = false;
      }
    }

    setValidationErrors(errors);
    return isValid;
  };

  useEffect(() => {
    const isValid = validateAllFields();
    onValidationChange(isValid);
    onDataChange(paymentData);
  }, [paymentData]);

  useEffect(() => {
    setCardType(detectCardType(paymentData.cardNumber));
  }, [paymentData.cardNumber]);

  const handleFieldChange = (field: keyof PaymentInfo | string, value: any) => {
    if (field === 'cardNumber') {
      const formatted = formatCardNumber(value);
      setPaymentData((prev) => ({ ...prev, cardNumber: formatted }));
    } else if (field === 'expirationDate') {
      const formatted = formatExpirationDate(value);
      setPaymentData((prev) => ({ ...prev, expirationDate: formatted }));
    } else if (field === 'cvv') {
      const digits = value.replace(/\D/g, '').slice(0, 4);
      setPaymentData((prev) => ({ ...prev, cvv: digits }));
    } else if (field === 'sameAsTraveler') {
      setPaymentData((prev) => ({ ...prev, sameAsTraveler: value }));
    } else if (field === 'saveCard') {
      setPaymentData((prev) => ({ ...prev, saveCard: value }));
    } else if (['street', 'city', 'state', 'zipCode', 'country'].includes(field)) {
      setPaymentData((prev) => ({
        ...prev,
        billingAddress: { ...prev.billingAddress, [field]: value },
      }));
    } else {
      setPaymentData((prev) => ({ ...prev, [field]: value }));
    }

    setTouchedFields((prev) => new Set(prev).add(field));

    if (validationErrors[field as keyof ValidationErrors]) {
      setValidationErrors((prev) => {
        const { [field as keyof ValidationErrors]: _, ...rest } = prev;
        return rest;
      });
    }
  };

  const handleFieldBlur = (field: keyof PaymentInfo | string) => {
    let value: any;
    if (['street', 'city', 'state', 'zipCode', 'country'].includes(field)) {
      value = paymentData.billingAddress[field as keyof typeof paymentData.billingAddress];
    } else {
      value = paymentData[field as keyof PaymentInfo];
    }

    const error = validateField(field, value);
    if (error) {
      setValidationErrors((prev) => ({ ...prev, [field]: error }));
    }
  };

  const getCardIcon = () => {
    switch (cardType) {
      case 'visa':
        return (
          <svg className="w-10 h-6" viewBox="0 0 48 32" fill="none">
            <rect width="48" height="32" rx="4" fill="#1434CB" />
            <text x="24" y="20" fill="white" fontSize="12" fontWeight="bold" textAnchor="middle">
              VISA
            </text>
          </svg>
        );
      case 'mastercard':
        return (
          <svg className="w-10 h-6" viewBox="0 0 48 32" fill="none">
            <rect width="48" height="32" rx="4" fill="#EB001B" />
            <circle cx="18" cy="16" r="8" fill="#FF5F00" />
            <circle cx="30" cy="16" r="8" fill="#F79E1B" />
          </svg>
        );
      case 'amex':
        return (
          <svg className="w-10 h-6" viewBox="0 0 48 32" fill="none">
            <rect width="48" height="32" rx="4" fill="#006FCF" />
            <text x="24" y="20" fill="white" fontSize="10" fontWeight="bold" textAnchor="middle">
              AMEX
            </text>
          </svg>
        );
      case 'discover':
        return (
          <svg className="w-10 h-6" viewBox="0 0 48 32" fill="none">
            <rect width="48" height="32" rx="4" fill="#FF6000" />
            <text x="24" y="20" fill="white" fontSize="9" fontWeight="bold" textAnchor="middle">
              DISCOVER
            </text>
          </svg>
        );
      default:
        return (
          <svg className="w-10 h-6" viewBox="0 0 48 32" fill="none">
            <rect width="48" height="32" rx="4" fill="#E5E7EB" stroke="#D1D5DB" />
          </svg>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment Method Selection */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-gray-900">Payment Method</h3>
        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => {
              const newData = { ...paymentData, paymentMethod: 'pay-now' as const };
              setPaymentData(newData);
              onDataChange(newData);
            }}
            className={`p-4 border-2 rounded-lg transition-all ${
              paymentData.paymentMethod === 'pay-now'
                ? 'border-blue-600 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <span className="font-semibold">Pay Now</span>
            </div>
            <p className="text-sm text-gray-600">Pay with credit/debit card</p>
          </button>

          <button
            type="button"
            onClick={() => {
              const newData = { ...paymentData, paymentMethod: 'pay-later' as const };
              setPaymentData(newData);
              onDataChange(newData);
            }}
            className={`p-4 border-2 rounded-lg transition-all ${
              paymentData.paymentMethod === 'pay-later'
                ? 'border-blue-600 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="font-semibold">Pay Later</span>
            </div>
            <p className="text-sm text-gray-600">Complete payment at hotel</p>
          </button>
        </div>
      </div>

      {/* Show card form only if Pay Now is selected */}
      {paymentData.paymentMethod === 'pay-now' && (
        <>
          {/* Security Notice */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
            <svg
              className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            <div>
              <h4 className="text-sm font-semibold text-blue-900 mb-1">Secure Payment</h4>
              <p className="text-sm text-blue-800">
                Your payment information is encrypted and secure. We never store your full card details.
              </p>
            </div>
          </div>

          {/* Card Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Card Information</h3>

            {/* Cardholder Name */}
            <div>
              <label
                htmlFor="cardholderName"
                className="block text-sm font-medium text-gray-700 mb-1.5"
              >
            Cardholder Name <span className="text-error">*</span>
          </label>
          <input
            type="text"
            id="cardholderName"
            value={paymentData.cardholderName}
            onChange={(e) => handleFieldChange('cardholderName', e.target.value)}
            onBlur={() => handleFieldBlur('cardholderName')}
            className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              validationErrors.cardholderName ? 'border-error focus:ring-error' : 'border-gray-300'
            }`}
            placeholder="John Doe"
            aria-invalid={!!validationErrors.cardholderName}
            aria-describedby={validationErrors.cardholderName ? 'cardholderName-error' : undefined}
          />
          {validationErrors.cardholderName && (
            <p id="cardholderName-error" className="mt-1.5 text-sm text-error" role="alert">
              {validationErrors.cardholderName}
            </p>
          )}
        </div>

        {/* Card Number */}
        <div>
          <label htmlFor="cardNumber" className="block text-sm font-medium text-gray-700 mb-1.5">
            Card Number <span className="text-error">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              id="cardNumber"
              value={paymentData.cardNumber}
              onChange={(e) => handleFieldChange('cardNumber', e.target.value)}
              onBlur={() => handleFieldBlur('cardNumber')}
              className={`w-full px-4 py-2.5 pr-14 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                validationErrors.cardNumber ? 'border-error focus:ring-error' : 'border-gray-300'
              }`}
              placeholder="1234 5678 9012 3456"
              aria-invalid={!!validationErrors.cardNumber}
              aria-describedby={validationErrors.cardNumber ? 'cardNumber-error' : undefined}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">{getCardIcon()}</div>
          </div>
          {validationErrors.cardNumber && (
            <p id="cardNumber-error" className="mt-1.5 text-sm text-error" role="alert">
              {validationErrors.cardNumber}
            </p>
          )}
        </div>

        {/* Expiration Date and CVV */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="expirationDate"
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              Expiration Date <span className="text-error">*</span>
            </label>
            <input
              type="text"
              id="expirationDate"
              value={paymentData.expirationDate}
              onChange={(e) => handleFieldChange('expirationDate', e.target.value)}
              onBlur={() => handleFieldBlur('expirationDate')}
              className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                validationErrors.expirationDate
                  ? 'border-error focus:ring-error'
                  : 'border-gray-300'
              }`}
              placeholder="MM/YY"
              maxLength={5}
              aria-invalid={!!validationErrors.expirationDate}
              aria-describedby={validationErrors.expirationDate ? 'expirationDate-error' : undefined}
            />
            {validationErrors.expirationDate && (
              <p id="expirationDate-error" className="mt-1.5 text-sm text-error" role="alert">
                {validationErrors.expirationDate}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cvv" className="block text-sm font-medium text-gray-700 mb-1.5">
              CVV <span className="text-error">*</span>
            </label>
            <input
              type="text"
              id="cvv"
              value={paymentData.cvv}
              onChange={(e) => handleFieldChange('cvv', e.target.value)}
              onBlur={() => handleFieldBlur('cvv')}
              className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                validationErrors.cvv ? 'border-error focus:ring-error' : 'border-gray-300'
              }`}
              placeholder={cardType === 'amex' ? '1234' : '123'}
              maxLength={4}
              aria-invalid={!!validationErrors.cvv}
              aria-describedby={validationErrors.cvv ? 'cvv-error' : undefined}
            />
            {validationErrors.cvv && (
              <p id="cvv-error" className="mt-1.5 text-sm text-error" role="alert">
                {validationErrors.cvv}
              </p>
            )}
            <p className="mt-1.5 text-xs text-gray-600">
              {cardType === 'amex' ? '4 digits on front' : '3 digits on back'}
            </p>
          </div>
        </div>
      </div>

      {/* Billing Address */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900">Billing Address</h3>

        {/* Same as Traveler Checkbox */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="sameAsTraveler"
            checked={paymentData.sameAsTraveler}
            onChange={(e) => handleFieldChange('sameAsTraveler', e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
          />
          <label htmlFor="sameAsTraveler" className="text-sm text-gray-700">
            Same as primary traveler address
          </label>
        </div>

        {!paymentData.sameAsTraveler && (
          <>
            {/* Street Address */}
            <div>
              <label htmlFor="street" className="block text-sm font-medium text-gray-700 mb-1.5">
                Street Address <span className="text-error">*</span>
              </label>
              <input
                type="text"
                id="street"
                value={paymentData.billingAddress.street}
                onChange={(e) => handleFieldChange('street', e.target.value)}
                onBlur={() => handleFieldBlur('street')}
                className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  validationErrors.street ? 'border-error focus:ring-error' : 'border-gray-300'
                }`}
                placeholder="123 Main St"
                aria-invalid={!!validationErrors.street}
                aria-describedby={validationErrors.street ? 'street-error' : undefined}
              />
              {validationErrors.street && (
                <p id="street-error" className="mt-1.5 text-sm text-error" role="alert">
                  {validationErrors.street}
                </p>
              )}
            </div>

            {/* City and State */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1.5">
                  City <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="city"
                  value={paymentData.billingAddress.city}
                  onChange={(e) => handleFieldChange('city', e.target.value)}
                  onBlur={() => handleFieldBlur('city')}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    validationErrors.city ? 'border-error focus:ring-error' : 'border-gray-300'
                  }`}
                  placeholder="New York"
                  aria-invalid={!!validationErrors.city}
                  aria-describedby={validationErrors.city ? 'city-error' : undefined}
                />
                {validationErrors.city && (
                  <p id="city-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.city}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="state" className="block text-sm font-medium text-gray-700 mb-1.5">
                  State <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="state"
                  value={paymentData.billingAddress.state}
                  onChange={(e) => handleFieldChange('state', e.target.value)}
                  onBlur={() => handleFieldBlur('state')}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    validationErrors.state ? 'border-error focus:ring-error' : 'border-gray-300'
                  }`}
                  placeholder="NY"
                  aria-invalid={!!validationErrors.state}
                  aria-describedby={validationErrors.state ? 'state-error' : undefined}
                />
                {validationErrors.state && (
                  <p id="state-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.state}
                  </p>
                )}
              </div>
            </div>

            {/* ZIP Code and Country */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="zipCode" className="block text-sm font-medium text-gray-700 mb-1.5">
                  ZIP Code <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="zipCode"
                  value={paymentData.billingAddress.zipCode}
                  onChange={(e) => handleFieldChange('zipCode', e.target.value)}
                  onBlur={() => handleFieldBlur('zipCode')}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    validationErrors.zipCode ? 'border-error focus:ring-error' : 'border-gray-300'
                  }`}
                  placeholder="10001"
                  aria-invalid={!!validationErrors.zipCode}
                  aria-describedby={validationErrors.zipCode ? 'zipCode-error' : undefined}
                />
                {validationErrors.zipCode && (
                  <p id="zipCode-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.zipCode}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="country" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Country <span className="text-error">*</span>
                </label>
                <select
                  id="country"
                  value={paymentData.billingAddress.country}
                  onChange={(e) => handleFieldChange('country', e.target.value)}
                  onBlur={() => handleFieldBlur('country')}
                  className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                    validationErrors.country ? 'border-error focus:ring-error' : 'border-gray-300'
                  }`}
                  aria-invalid={!!validationErrors.country}
                  aria-describedby={validationErrors.country ? 'country-error' : undefined}
                >
                  <option value="US">United States</option>
                  <option value="CA">Canada</option>
                  <option value="GB">United Kingdom</option>
                  <option value="AU">Australia</option>
                  <option value="FR">France</option>
                  <option value="DE">Germany</option>
                  <option value="IT">Italy</option>
                  <option value="ES">Spain</option>
                </select>
                {validationErrors.country && (
                  <p id="country-error" className="mt-1.5 text-sm text-error" role="alert">
                    {validationErrors.country}
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Save Card Checkbox */}
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="saveCard"
          checked={paymentData.saveCard}
          onChange={(e) => handleFieldChange('saveCard', e.target.checked)}
          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
        />
        <label htmlFor="saveCard" className="text-sm text-gray-700">
          Save card for future bookings (optional)
        </label>
      </div>

      {/* Terms and Conditions */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <p className="text-sm text-gray-700">
          By completing this booking, you agree to our{' '}
          <a href="/terms" className="text-blue-600 hover:underline">
            Terms and Conditions
          </a>{' '}
          and{' '}
          <a href="/privacy" className="text-blue-600 hover:underline">
            Privacy Policy
          </a>
          . Your payment will be processed securely.
        </p>
      </div>
        </>
      )}

      {/* Pay Later Notice */}
      {paymentData.paymentMethod === 'pay-later' && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <h4 className="text-sm font-semibold text-green-900 mb-1">Pay Later Selected</h4>
              <p className="text-sm text-green-800">
                You can complete the payment at the hotel during check-in. A confirmation email will be sent with your booking details.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

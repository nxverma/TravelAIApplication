import { useState, useEffect } from 'react';

export interface TravelerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  passportNumber?: string;
  specialRequirements?: string;
}

interface TravelerDetailsFormProps {
  travelers: number;
  onValidationChange: (isValid: boolean) => void;
  onDataChange: (travelers: TravelerInfo[]) => void;
  initialData?: TravelerInfo[];
}

interface ValidationErrors {
  [key: number]: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
    passportNumber?: string;
  };
}

export default function TravelerDetailsForm({
  travelers,
  onValidationChange,
  onDataChange,
  initialData = [],
}: TravelerDetailsFormProps) {
  const [travelersData, setTravelersData] = useState<TravelerInfo[]>(() => {
    // Initialize with existing data or empty forms
    const data: TravelerInfo[] = [];
    for (let i = 0; i < travelers; i++) {
      data.push(
        initialData[i] || {
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          dateOfBirth: '',
          passportNumber: '',
          specialRequirements: '',
        }
      );
    }
    return data;
  });

  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set([0]));
  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set());

  // Update travelers data when count changes
  useEffect(() => {
    setTravelersData((prev) => {
      const newData = [...prev];
      while (newData.length < travelers) {
        newData.push({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          dateOfBirth: '',
          passportNumber: '',
          specialRequirements: '',
        });
      }
      return newData.slice(0, travelers);
    });
  }, [travelers]);

  const validateField = (
    travelerIndex: number,
    field: keyof TravelerInfo,
    value: string
  ): string | undefined => {
    const isPrimaryTraveler = travelerIndex === 0;

    switch (field) {
      case 'firstName':
        if (!value.trim()) return 'First name is required';
        if (value.trim().length < 2) return 'First name must be at least 2 characters';
        break;

      case 'lastName':
        if (!value.trim()) return 'Last name is required';
        if (value.trim().length < 2) return 'Last name must be at least 2 characters';
        break;

      case 'email':
        if (!value.trim()) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Please enter a valid email';
        break;

      case 'phone':
        if (!value.trim()) return 'Phone number is required';
        if (!/^\+?[\d\s\-()]{10,}$/.test(value)) return 'Please enter a valid phone number';
        break;

      case 'dateOfBirth':
        if (!value) return 'Date of birth is required';
        const dob = new Date(value);
        const today = new Date();
        const age = today.getFullYear() - dob.getFullYear();
        const monthDiff = today.getMonth() - dob.getMonth();
        const actualAge =
          monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())
            ? age - 1
            : age;

        if (isPrimaryTraveler && actualAge < 18) {
          return 'Primary traveler must be at least 18 years old';
        }
        if (actualAge < 0 || actualAge > 120) {
          return 'Please enter a valid date of birth';
        }
        break;
    }

    return undefined;
  };

  const validateAllFields = (): boolean => {
    const errors: ValidationErrors = {};
    let isValid = true;

    travelersData.forEach((traveler, index) => {
      const travelerErrors: any = {};

      const firstNameError = validateField(index, 'firstName', traveler.firstName);
      if (firstNameError) {
        travelerErrors.firstName = firstNameError;
        isValid = false;
      }

      const lastNameError = validateField(index, 'lastName', traveler.lastName);
      if (lastNameError) {
        travelerErrors.lastName = lastNameError;
        isValid = false;
      }

      const emailError = validateField(index, 'email', traveler.email);
      if (emailError) {
        travelerErrors.email = emailError;
        isValid = false;
      }

      const phoneError = validateField(index, 'phone', traveler.phone);
      if (phoneError) {
        travelerErrors.phone = phoneError;
        isValid = false;
      }

      const dobError = validateField(index, 'dateOfBirth', traveler.dateOfBirth);
      if (dobError) {
        travelerErrors.dateOfBirth = dobError;
        isValid = false;
      }

      if (Object.keys(travelerErrors).length > 0) {
        errors[index] = travelerErrors;
      }
    });

    setValidationErrors(errors);
    return isValid;
  };

  useEffect(() => {
    const isValid = validateAllFields();
    onValidationChange(isValid);
    onDataChange(travelersData);
  }, [travelersData]);

  const handleFieldChange = (
    travelerIndex: number,
    field: keyof TravelerInfo,
    value: string
  ) => {
    setTravelersData((prev) => {
      const newData = [...prev];
      newData[travelerIndex] = { ...newData[travelerIndex], [field]: value };
      return newData;
    });

    // Mark field as touched
    setTouchedFields((prev) => new Set(prev).add(`${travelerIndex}-${field}`));

    // Clear error for this field
    if (validationErrors[travelerIndex]?.[field as keyof ValidationErrors[number]]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        if (newErrors[travelerIndex]) {
          const { [field as keyof ValidationErrors[number]]: _, ...rest } = newErrors[
            travelerIndex
          ] as any;
          newErrors[travelerIndex] = rest;
          if (Object.keys(rest).length === 0) {
            delete newErrors[travelerIndex];
          }
        }
        return newErrors;
      });
    }
  };

  const handleFieldBlur = (travelerIndex: number, field: keyof TravelerInfo) => {
    const value = travelersData[travelerIndex][field] || '';
    const error = validateField(travelerIndex, field, value);

    if (error) {
      setValidationErrors((prev) => ({
        ...prev,
        [travelerIndex]: {
          ...prev[travelerIndex],
          [field]: error,
        },
      }));
    }
  };

  const toggleSection = (index: number) => {
    setExpandedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  const getTravelerLabel = (index: number): string => {
    if (index === 0) return 'Primary Traveler';
    return `Traveler ${index + 1}`;
  };

  const isFieldTouched = (travelerIndex: number, field: string): boolean => {
    return touchedFields.has(`${travelerIndex}-${field}`);
  };

  return (
    <div className="space-y-4">
      {travelersData.map((traveler, index) => {
        const isExpanded = expandedSections.has(index);
        const hasErrors = validationErrors[index] && Object.keys(validationErrors[index]).length > 0;

        return (
          <div
            key={index}
            className={`bg-white rounded-lg border-2 transition-colors ${
              hasErrors ? 'border-error' : 'border-gray-200'
            }`}
          >
            {/* Section Header */}
            <button
              type="button"
              onClick={() => toggleSection(index)}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-lg"
              aria-expanded={isExpanded}
              aria-controls={`traveler-${index}-form`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${
                    index === 0 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {index + 1}
                </div>
                <div className="text-left">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {getTravelerLabel(index)}
                  </h3>
                  {traveler.firstName && traveler.lastName && (
                    <p className="text-sm text-gray-600">
                      {traveler.firstName} {traveler.lastName}
                    </p>
                  )}
                </div>
              </div>
              <svg
                className={`w-5 h-5 text-gray-400 transition-transform ${
                  isExpanded ? 'transform rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {/* Form Fields */}
            {isExpanded && (
              <div id={`traveler-${index}-form`} className="px-6 pb-6 space-y-4">
                {/* Name Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor={`firstName-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      First Name <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      id={`firstName-${index}`}
                      value={traveler.firstName}
                      onChange={(e) => handleFieldChange(index, 'firstName', e.target.value)}
                      onBlur={() => handleFieldBlur(index, 'firstName')}
                      className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        validationErrors[index]?.firstName
                          ? 'border-error focus:ring-error'
                          : 'border-gray-300'
                      }`}
                      placeholder="John"
                      aria-invalid={!!validationErrors[index]?.firstName}
                      aria-describedby={
                        validationErrors[index]?.firstName
                          ? `firstName-${index}-error`
                          : undefined
                      }
                    />
                    {validationErrors[index]?.firstName && (
                      <p
                        id={`firstName-${index}-error`}
                        className="mt-1.5 text-sm text-error"
                        role="alert"
                      >
                        {validationErrors[index].firstName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`lastName-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Last Name <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      id={`lastName-${index}`}
                      value={traveler.lastName}
                      onChange={(e) => handleFieldChange(index, 'lastName', e.target.value)}
                      onBlur={() => handleFieldBlur(index, 'lastName')}
                      className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        validationErrors[index]?.lastName
                          ? 'border-error focus:ring-error'
                          : 'border-gray-300'
                      }`}
                      placeholder="Doe"
                      aria-invalid={!!validationErrors[index]?.lastName}
                      aria-describedby={
                        validationErrors[index]?.lastName
                          ? `lastName-${index}-error`
                          : undefined
                      }
                    />
                    {validationErrors[index]?.lastName && (
                      <p
                        id={`lastName-${index}-error`}
                        className="mt-1.5 text-sm text-error"
                        role="alert"
                      >
                        {validationErrors[index].lastName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Contact Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor={`email-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Email Address <span className="text-error">*</span>
                    </label>
                    <input
                      type="email"
                      id={`email-${index}`}
                      value={traveler.email}
                      onChange={(e) => handleFieldChange(index, 'email', e.target.value)}
                      onBlur={() => handleFieldBlur(index, 'email')}
                      className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        validationErrors[index]?.email
                          ? 'border-error focus:ring-error'
                          : 'border-gray-300'
                      }`}
                      placeholder="john.doe@example.com"
                      aria-invalid={!!validationErrors[index]?.email}
                      aria-describedby={
                        validationErrors[index]?.email ? `email-${index}-error` : undefined
                      }
                    />
                    {validationErrors[index]?.email && (
                      <p
                        id={`email-${index}-error`}
                        className="mt-1.5 text-sm text-error"
                        role="alert"
                      >
                        {validationErrors[index].email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`phone-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Phone Number <span className="text-error">*</span>
                    </label>
                    <input
                      type="tel"
                      id={`phone-${index}`}
                      value={traveler.phone}
                      onChange={(e) => handleFieldChange(index, 'phone', e.target.value)}
                      onBlur={() => handleFieldBlur(index, 'phone')}
                      className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        validationErrors[index]?.phone
                          ? 'border-error focus:ring-error'
                          : 'border-gray-300'
                      }`}
                      placeholder="+1 (555) 123-4567"
                      aria-invalid={!!validationErrors[index]?.phone}
                      aria-describedby={
                        validationErrors[index]?.phone ? `phone-${index}-error` : undefined
                      }
                    />
                    {validationErrors[index]?.phone && (
                      <p
                        id={`phone-${index}-error`}
                        className="mt-1.5 text-sm text-error"
                        role="alert"
                      >
                        {validationErrors[index].phone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Date of Birth and Passport */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor={`dateOfBirth-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Date of Birth <span className="text-error">*</span>
                    </label>
                    <input
                      type="date"
                      id={`dateOfBirth-${index}`}
                      value={traveler.dateOfBirth}
                      onChange={(e) => handleFieldChange(index, 'dateOfBirth', e.target.value)}
                      onBlur={() => handleFieldBlur(index, 'dateOfBirth')}
                      max={new Date().toISOString().split('T')[0]}
                      className={`w-full px-4 py-2.5 border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        validationErrors[index]?.dateOfBirth
                          ? 'border-error focus:ring-error'
                          : 'border-gray-300'
                      }`}
                      aria-invalid={!!validationErrors[index]?.dateOfBirth}
                      aria-describedby={
                        validationErrors[index]?.dateOfBirth
                          ? `dateOfBirth-${index}-error`
                          : undefined
                      }
                    />
                    {validationErrors[index]?.dateOfBirth && (
                      <p
                        id={`dateOfBirth-${index}-error`}
                        className="mt-1.5 text-sm text-error"
                        role="alert"
                      >
                        {validationErrors[index].dateOfBirth}
                      </p>
                    )}
                    {index === 0 && (
                      <p className="mt-1.5 text-xs text-gray-600">
                        Primary traveler must be 18 or older
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor={`passportNumber-${index}`}
                      className="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Passport Number{' '}
                      <span className="text-gray-500 text-xs">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      id={`passportNumber-${index}`}
                      value={traveler.passportNumber}
                      onChange={(e) =>
                        handleFieldChange(index, 'passportNumber', e.target.value)
                      }
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="A12345678"
                    />
                    <p className="mt-1.5 text-xs text-gray-600">
                      Required for international trips
                    </p>
                  </div>
                </div>

                {/* Special Requirements */}
                <div>
                  <label
                    htmlFor={`specialRequirements-${index}`}
                    className="block text-sm font-medium text-gray-700 mb-1.5"
                  >
                    Special Requirements{' '}
                    <span className="text-gray-500 text-xs">(Optional)</span>
                  </label>
                  <textarea
                    id={`specialRequirements-${index}`}
                    value={traveler.specialRequirements}
                    onChange={(e) =>
                      handleFieldChange(index, 'specialRequirements', e.target.value)
                    }
                    rows={3}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    placeholder="Dietary restrictions, accessibility needs, etc."
                  />
                  <p className="mt-1.5 text-xs text-gray-600">
                    Include any dietary restrictions, accessibility needs, or other special
                    requests
                  </p>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

# Email Templates Implementation Guide

This guide explains how to use the booking confirmation email templates in the Travel AI application.

## Overview

The email templates are designed to provide professional, branded booking confirmations for different types of travel bookings:

- **Rail Bookings**: Train and rail journey confirmations
- **Bus Bookings**: Bus and coach journey confirmations  
- **Hotel Bookings**: Hotel and accommodation reservations

## Architecture

### Template Storage

Templates are stored in two locations:

1. **Source Files** (Development): `lambda/functions/notifications/templates/`
   - HTML templates: `*.html`
   - Text templates: `*.txt`
   - Configuration: `template-config.json`

2. **Amazon SES** (Runtime): Templates are registered in SES with stage-specific names
   - Format: `travel-ai-booking-confirmation-{type}-{stage}`
   - Example: `travel-ai-booking-confirmation-rail-prod`

### Template Selection Logic

The notification manager automatically selects the appropriate template based on the `bookingType` field in the notification data:

```javascript
// In notification-manager.js
function getEmailTemplateName(type, data = {}) {
  if (type === 'booking_confirmation' && data.bookingType) {
    const bookingType = data.bookingType.toLowerCase(); // 'rail', 'bus', or 'hotel'
    return `travel-ai-booking-confirmation-${bookingType}-${stage}`;
  }
  // ... fallback to generic template
}
```

## Deployment

### Prerequisites

1. AWS credentials configured with SES permissions
2. Node.js 18+ installed
3. Required npm packages:
   ```bash
   npm install @aws-sdk/client-ses mustache
   ```

### Deploy Templates to SES

Use the deployment script to register templates with SES:

```bash
# Deploy to development
cd lambda/functions/notifications/templates
node deploy-templates.js --stage dev --region us-east-1

# Deploy to production
node deploy-templates.js --stage prod --region us-east-1

# Dry run (preview without deploying)
node deploy-templates.js --stage dev --dry-run
```

### Preview Templates Locally

Generate HTML previews with test data:

```bash
# Preview all templates
node preview-templates.js

# Preview specific template
node preview-templates.js --template rail

# Custom output directory
node preview-templates.js --output ./my-previews
```

Preview files will be saved to `./previews/` directory:
- `booking-confirmation-rail-preview.html`
- `booking-confirmation-rail-preview.txt`
- `booking-confirmation-rail-data.json`

## Usage

### Sending Booking Confirmation Emails

#### From Booking Service

When a booking is created, send a notification with the booking type:

```javascript
// In booking service Lambda
const notificationPayload = {
  type: 'booking_confirmation',
  channels: ['email', 'sms'],
  data: {
    bookingType: 'rail', // or 'bus', 'hotel'
    bookingId: 'RAIL123456',
    confirmationCode: 'ABC123',
    userName: user.name,
    // ... other booking details
  }
};

// Call notification manager
await axios.post('/notifications/send', notificationPayload);
```

#### Rail Booking Example

```javascript
const railBookingData = {
  bookingType: 'rail',
  bookingId: 'RAIL123456',
  confirmationCode: 'ABC123',
  bookingDate: '2024-01-15',
  userName: 'John Doe',
  
  // Journey details
  departureTime: '09:30 AM',
  departureStation: 'New York Penn Station',
  arrivalTime: '12:45 PM',
  arrivalStation: 'Boston South Station',
  travelDate: 'February 1, 2024',
  trainNumber: 'Acela 2150',
  travelClass: 'Business Class',
  seatNumbers: '12A, 12B',
  duration: '3h 15m',
  
  // Passenger details
  travelers: 2,
  passengerNames: [
    { passengerNumber: 1, passengerName: 'John Doe' },
    { passengerNumber: 2, passengerName: 'Jane Doe' }
  ],
  
  // Payment details
  ticketPrice: '280.00',
  taxes: '28.00',
  currency: 'USD',
  totalAmount: '308.00',
  paymentMethod: 'Visa ending in 4242',
  
  // URLs
  bookingUrl: 'https://travelai.com/bookings/RAIL123456',
  supportPhone: '+1-800-TRAVEL-AI'
};
```

#### Bus Booking Example

```javascript
const busBookingData = {
  bookingType: 'bus',
  bookingId: 'BUS789012',
  confirmationCode: 'XYZ789',
  userName: 'Jane Smith',
  
  // Journey details
  departureTime: '08:00 AM',
  departureLocation: 'San Francisco Bus Terminal',
  departureAddress: '200 Folsom St, San Francisco, CA 94105',
  arrivalTime: '02:30 PM',
  arrivalLocation: 'Los Angeles Union Station',
  arrivalAddress: '800 N Alameda St, Los Angeles, CA 90012',
  travelDate: 'February 5, 2024',
  busOperator: 'Greyhound',
  busNumber: 'GH-1234',
  busType: 'Express Coach',
  seatNumbers: '15A, 15B',
  duration: '6h 30m',
  
  // Amenities
  amenities: {
    hasWifi: true,
    hasAC: true,
    hasCharging: true,
    hasRestroom: true,
    hasRefreshments: false,
    hasEntertainment: true
  },
  
  // Payment details
  travelers: 2,
  ticketPrice: '120.00',
  bookingFee: '10.00',
  taxes: '13.00',
  currency: 'USD',
  totalAmount: '143.00',
  paymentMethod: 'Mastercard ending in 5678'
};
```

#### Hotel Booking Example

```javascript
const hotelBookingData = {
  bookingType: 'hotel',
  bookingId: 'HTL345678',
  confirmationCode: 'DEF456',
  userName: 'Alice Johnson',
  
  // Hotel details
  hotelName: 'Grand Plaza Hotel',
  hotelAddress: '123 Main Street',
  city: 'New York',
  country: 'USA',
  hotelPhone: '+1-212-555-0100',
  hotelImage: 'https://example.com/hotel-image.jpg',
  hotelRating: '4.5',
  stars: '★★★★★',
  
  // Stay details
  checkInDate: 'February 10, 2024',
  checkInTime: '3:00 PM',
  checkOutDate: 'February 13, 2024',
  checkOutTime: '11:00 AM',
  numberOfNights: 3,
  roomType: 'Deluxe King Room',
  numberOfRooms: 1,
  numberOfGuests: 2,
  bedType: 'King Bed',
  mealPlan: 'Breakfast Included',
  
  // Guest details
  primaryGuestName: 'Alice Johnson',
  guestEmail: 'alice.johnson@example.com',
  guestPhone: '+1-555-123-4567',
  specialRequests: 'High floor, city view preferred',
  
  // Amenities
  amenities: {
    hasFreeWifi: true,
    hasParking: true,
    hasPool: true,
    hasGym: true,
    hasSpa: true,
    hasRestaurant: true,
    hasRoomService: true,
    hasAirport: true,
    hasPetFriendly: false
  },
  
  // Payment details
  roomRate: '450.00',
  taxes: '67.50',
  resortFee: '30.00',
  currency: 'USD',
  totalAmount: '547.50',
  paymentMethod: 'Amex ending in 9012',
  paymentStatus: 'Paid in Full',
  
  // Policies
  parkingInfo: 'Valet parking available for $45/night',
  cancellationPolicy: 'Free cancellation until 48 hours before check-in',
  cancellationDeadline: 'February 8, 2024 at 3:00 PM'
};
```

## Template Customization

### Updating Templates

1. Edit the HTML/text template files in `lambda/functions/notifications/templates/`
2. Test locally using the preview script
3. Deploy to SES using the deployment script

### Adding New Variables

1. Add the variable to the template HTML/text files using Mustache syntax: `{{variableName}}`
2. Update `template-config.json` to document the new variable
3. Update the test data in `template-config.json`
4. Redeploy templates to SES

### Branding Updates

To update branding across all templates:

1. **Colors**: Update the gradient colors in the `<style>` section
   - Rail: `#667eea` to `#764ba2` (purple)
   - Bus: `#f59e0b` to `#d97706` (orange)
   - Hotel: `#10b981` to `#059669` (green)

2. **Logo**: Add logo image URL in the header section

3. **Footer**: Update company information in the footer section

4. **Fonts**: Change font families in the `body` style

## Testing

### Unit Tests

Test the template selection logic:

```javascript
// In notification-manager.test.js
describe('Email template selection', () => {
  it('should select rail template for rail bookings', () => {
    const templateName = getEmailTemplateName('booking_confirmation', {
      bookingType: 'rail'
    });
    expect(templateName).toBe('travel-ai-booking-confirmation-rail-dev');
  });
  
  it('should select bus template for bus bookings', () => {
    const templateName = getEmailTemplateName('booking_confirmation', {
      bookingType: 'bus'
    });
    expect(templateName).toBe('travel-ai-booking-confirmation-bus-dev');
  });
  
  it('should select hotel template for hotel bookings', () => {
    const templateName = getEmailTemplateName('booking_confirmation', {
      bookingType: 'hotel'
    });
    expect(templateName).toBe('travel-ai-booking-confirmation-hotel-dev');
  });
  
  it('should fallback to generic template for unknown booking types', () => {
    const templateName = getEmailTemplateName('booking_confirmation', {
      bookingType: 'unknown'
    });
    expect(templateName).toBe('travel-ai-booking-confirmation-dev');
  });
});
```

### Integration Tests

Test sending emails with SES:

```javascript
// Send test email
const { SESClient, SendTemplatedEmailCommand } = require('@aws-sdk/client-ses');

const sesClient = new SESClient({ region: 'us-east-1' });

const testEmail = async () => {
  const command = new SendTemplatedEmailCommand({
    Source: 'noreply@travelai.com',
    Destination: {
      ToAddresses: ['test@example.com']
    },
    Template: 'travel-ai-booking-confirmation-rail-dev',
    TemplateData: JSON.stringify({
      userName: 'Test User',
      bookingId: 'TEST123',
      // ... other test data
    })
  });
  
  await sesClient.send(command);
};
```

### Email Client Testing

Test templates in different email clients:

1. **Gmail**: Web and mobile app
2. **Outlook**: Desktop and web
3. **Apple Mail**: macOS and iOS
4. **Yahoo Mail**: Web
5. **Mobile clients**: iOS Mail, Android Gmail

Use services like Litmus or Email on Acid for comprehensive testing.

## Troubleshooting

### Template Not Found Error

**Error**: `TemplateDoesNotExist`

**Solution**:
1. Verify template is deployed to SES: `aws ses list-templates`
2. Check template name matches the expected format
3. Verify stage and region are correct
4. Redeploy templates using deployment script

### Variables Not Rendering

**Error**: Variables show as `{{variableName}}` in email

**Solution**:
1. Verify variable names match exactly (case-sensitive)
2. Check that data is passed as JSON string to SES
3. Ensure Mustache syntax is correct
4. Test with preview script to verify rendering

### Email Not Received

**Possible causes**:
1. Email address not verified in SES (sandbox mode)
2. SES sending limits reached
3. Email in spam folder
4. Bounce or complaint on recipient address

**Solution**:
1. Check SES sending statistics in AWS console
2. Review CloudWatch logs for errors
3. Verify email identity is verified
4. Check SES reputation dashboard

### Styling Issues

**Problem**: Email looks different in various clients

**Solution**:
1. Use inline CSS (already implemented)
2. Test in multiple email clients
3. Avoid advanced CSS features
4. Use table-based layouts for complex designs
5. Provide text fallback version

## Best Practices

1. **Always provide both HTML and text versions** for maximum compatibility
2. **Test thoroughly** across different email clients before deploying
3. **Keep templates under 100KB** for optimal delivery
4. **Use inline CSS** for styling (already implemented)
5. **Include unsubscribe links** for compliance
6. **Provide clear call-to-action buttons**
7. **Use responsive design** for mobile devices
8. **Include alt text** for images
9. **Test with real data** before production deployment
10. **Monitor delivery rates** and adjust as needed

## Monitoring

### CloudWatch Metrics

Monitor email delivery:
- SES send rate
- Bounce rate
- Complaint rate
- Delivery rate

### SES Event Publishing

Configure SES to publish events to SNS:
- Bounces → `travel-ai-ses-bounces-{stage}`
- Complaints → `travel-ai-ses-complaints-{stage}`
- Deliveries → `travel-ai-ses-deliveries-{stage}`

### Alarms

Set up CloudWatch alarms for:
- High bounce rate (> 5%)
- High complaint rate (> 0.1%)
- Low delivery rate (< 95%)

## Support

For issues or questions:
- Email: support@travelai.com
- Documentation: https://docs.travelai.com
- GitHub: https://github.com/travelai/issues

## License

Copyright © 2024 Travel AI, Inc. All rights reserved.

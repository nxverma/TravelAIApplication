# Email Templates for Booking Confirmations

This directory contains professional email templates for booking confirmations in the Travel AI application. The templates are designed to be used with Amazon SES and support different booking types.

## Template Types

### 1. Rail Booking Confirmation
- **HTML**: `booking-confirmation-rail.html`
- **Text**: `booking-confirmation-rail.txt`
- **Use Case**: Train and rail journey bookings
- **Color Theme**: Purple gradient (#667eea to #764ba2)

### 2. Bus Booking Confirmation
- **HTML**: `booking-confirmation-bus.html`
- **Text**: `booking-confirmation-bus.txt`
- **Use Case**: Bus and coach journey bookings
- **Color Theme**: Orange gradient (#f59e0b to #d97706)

### 3. Hotel Booking Confirmation
- **HTML**: `booking-confirmation-hotel.html`
- **Text**: `booking-confirmation-hotel.txt`
- **Use Case**: Hotel and accommodation reservations
- **Color Theme**: Green gradient (#10b981 to #059669)

## Template Features

### Design Elements
- **Responsive Design**: Mobile-friendly layouts that adapt to different screen sizes
- **Professional Branding**: Consistent Travel AI branding with gradient headers
- **Clear Visual Hierarchy**: Well-organized sections with clear headings
- **Call-to-Action Buttons**: Prominent buttons for viewing full itineraries
- **Accessibility**: High contrast colors and readable fonts

### Content Sections

All templates include:
1. **Header**: Branded header with booking type icon
2. **Greeting**: Personalized greeting with user name
3. **Confirmation Details**: Booking ID and confirmation code
4. **Journey/Stay Details**: Specific details based on booking type
5. **Passenger/Guest Information**: Traveler details
6. **Payment Summary**: Itemized cost breakdown
7. **Important Information**: Key details and instructions
8. **Call-to-Action**: Link to view full booking
9. **Footer**: Contact information and links

### Booking-Specific Features

#### Rail Templates
- Journey timeline with departure/arrival times and stations
- Train number and class information
- Seat assignments
- Duration display
- Check-in instructions

#### Bus Templates
- Departure and arrival locations with addresses
- Bus operator and number
- Onboard amenities (WiFi, AC, charging, etc.)
- Boarding point information
- Baggage allowance notes

#### Hotel Templates
- Hotel image display
- Star rating visualization
- Check-in/check-out dates and times
- Room type and bed configuration
- Hotel amenities (pool, gym, spa, etc.)
- Meal plan information
- Special requests display
- Cancellation policy

## Template Variables

### Common Variables (All Templates)

```
{{userName}}           - User's name
{{bookingId}}          - Unique booking identifier
{{confirmationCode}}   - Booking confirmation code
{{bookingDate}}        - Date when booking was made
{{travelers}}          - Number of travelers/guests
{{currency}}           - Currency code (USD, EUR, etc.)
{{totalAmount}}        - Total amount paid
{{paymentMethod}}      - Payment method used
{{bookingUrl}}         - Link to view full booking
{{dashboardUrl}}       - Link to user dashboard
{{preferencesUrl}}     - Link to email preferences
{{helpUrl}}            - Link to help center
{{unsubscribeUrl}}     - Link to unsubscribe
{{supportPhone}}       - Support phone number
```

### Rail-Specific Variables

```
{{departureTime}}      - Departure time
{{departureStation}}   - Departure station name
{{arrivalTime}}        - Arrival time
{{arrivalStation}}     - Arrival station name
{{travelDate}}         - Date of travel
{{trainNumber}}        - Train number
{{travelClass}}        - Class of travel (First, Second, etc.)
{{seatNumbers}}        - Seat numbers
{{duration}}           - Journey duration
{{ticketPrice}}        - Base ticket price
{{bookingFee}}         - Booking fee (optional)
{{taxes}}              - Taxes and fees (optional)
{{passengerNames}}     - Array of passenger details
  {{passengerNumber}}  - Passenger number
  {{passengerName}}    - Passenger name
```

### Bus-Specific Variables

```
{{departureTime}}      - Departure time
{{departureLocation}}  - Departure location name
{{departureAddress}}   - Departure location address
{{arrivalTime}}        - Arrival time
{{arrivalLocation}}    - Arrival location name
{{arrivalAddress}}     - Arrival location address
{{travelDate}}         - Date of travel
{{busOperator}}        - Bus operator name
{{busNumber}}          - Bus number
{{busType}}            - Type of bus (optional)
{{seatNumbers}}        - Seat numbers
{{duration}}           - Journey duration
{{ticketPrice}}        - Base ticket price
{{bookingFee}}         - Booking fee (optional)
{{taxes}}              - Taxes and fees (optional)
{{amenities}}          - Amenities object (optional)
  {{hasWifi}}          - WiFi available
  {{hasAC}}            - Air conditioning
  {{hasCharging}}      - Charging ports
  {{hasRestroom}}      - Restroom available
  {{hasRefreshments}}  - Refreshments available
  {{hasEntertainment}} - Entertainment available
{{passengerNames}}     - Array of passenger details
```

### Hotel-Specific Variables

```
{{hotelName}}          - Hotel name
{{hotelAddress}}       - Hotel address
{{city}}               - City
{{country}}            - Country
{{hotelPhone}}         - Hotel phone number (optional)
{{hotelImage}}         - Hotel image URL (optional)
{{hotelRating}}        - Hotel rating (optional)
{{stars}}              - Star rating display (optional)
{{checkInDate}}        - Check-in date
{{checkInTime}}        - Check-in time
{{checkOutDate}}       - Check-out date
{{checkOutTime}}       - Check-out time
{{numberOfNights}}     - Number of nights
{{roomType}}           - Room type
{{numberOfRooms}}      - Number of rooms
{{numberOfGuests}}     - Number of guests
{{bedType}}            - Bed type (optional)
{{mealPlan}}           - Meal plan (optional)
{{roomRate}}           - Room rate
{{taxes}}              - Taxes and fees (optional)
{{resortFee}}          - Resort fee (optional)
{{paymentStatus}}      - Payment status (optional)
{{primaryGuestName}}   - Primary guest name
{{guestEmail}}         - Guest email (optional)
{{guestPhone}}         - Guest phone (optional)
{{additionalGuests}}   - Additional guests (optional)
{{specialRequests}}    - Special requests (optional)
{{parkingInfo}}        - Parking information (optional)
{{cancellationPolicy}} - Cancellation policy (optional)
{{cancellationDeadline}} - Cancellation deadline (optional)
{{amenities}}          - Amenities object (optional)
  {{hasFreeWifi}}      - Free WiFi
  {{hasParking}}       - Parking
  {{hasPool}}          - Swimming pool
  {{hasGym}}           - Fitness center
  {{hasSpa}}           - Spa
  {{hasRestaurant}}    - Restaurant
  {{hasRoomService}}   - Room service
  {{hasAirport}}       - Airport shuttle
  {{hasPetFriendly}}   - Pet friendly
```

## Usage with Amazon SES

### Creating SES Templates

These templates need to be registered with Amazon SES. The CDK infrastructure code in `infrastructure/lib/notification-stack.ts` handles this automatically.

### Template Naming Convention

Templates are named with the following pattern:
```
travel-ai-booking-confirmation-{type}-{stage}
```

Examples:
- `travel-ai-booking-confirmation-rail-dev`
- `travel-ai-booking-confirmation-bus-prod`
- `travel-ai-booking-confirmation-hotel-staging`

### Sending Emails

Use the notification manager Lambda function to send emails:

```javascript
const notificationData = {
  type: 'booking_confirmation',
  channels: ['email'],
  data: {
    bookingType: 'rail', // or 'bus', 'hotel'
    bookingId: 'BK123456',
    confirmationCode: 'ABC123',
    userName: 'John Doe',
    // ... other template variables
  }
};
```

## Template Syntax

Templates use **Mustache** syntax for variable substitution:

### Simple Variables
```html
{{variableName}}
```

### Conditional Sections
```html
{{#variableName}}
  Content shown if variableName is truthy
{{/variableName}}
```

### Inverted Sections
```html
{{^variableName}}
  Content shown if variableName is falsy
{{/variableName}}
```

### Lists/Arrays
```html
{{#arrayName}}
  {{itemProperty}}
{{/arrayName}}
```

## Testing Templates

### Local Testing

1. Use an online Mustache template tester
2. Copy the HTML template content
3. Provide sample JSON data with all variables
4. Preview the rendered output

### SES Testing

1. Create a test template in SES console
2. Use the "Send Test Email" feature
3. Provide test data in JSON format
4. Send to a verified email address

### Sample Test Data

#### Rail Booking
```json
{
  "userName": "John Doe",
  "bookingId": "RAIL123456",
  "confirmationCode": "ABC123",
  "bookingDate": "2024-01-15",
  "departureTime": "09:30 AM",
  "departureStation": "New York Penn Station",
  "arrivalTime": "12:45 PM",
  "arrivalStation": "Boston South Station",
  "travelDate": "2024-02-01",
  "trainNumber": "Acela 2150",
  "travelClass": "Business Class",
  "seatNumbers": "12A, 12B",
  "duration": "3h 15m",
  "travelers": 2,
  "ticketPrice": "280.00",
  "taxes": "28.00",
  "currency": "USD",
  "totalAmount": "308.00",
  "paymentMethod": "Visa ending in 4242",
  "bookingUrl": "https://travelai.com/bookings/RAIL123456",
  "dashboardUrl": "https://travelai.com/dashboard",
  "supportPhone": "+1-800-TRAVEL-AI"
}
```

## Customization

### Branding
- Update colors in the CSS `<style>` section
- Replace "Travel AI" with your brand name
- Update footer contact information
- Add your logo URL

### Layout
- Modify the responsive breakpoints in media queries
- Adjust padding and spacing values
- Change font families and sizes

### Content
- Update support contact information
- Modify footer links
- Customize important information sections
- Add or remove sections as needed

## Best Practices

1. **Always provide both HTML and text versions** for email clients that don't support HTML
2. **Test on multiple email clients** (Gmail, Outlook, Apple Mail, etc.)
3. **Keep file sizes small** - optimize images and inline CSS
4. **Use inline CSS** - many email clients strip `<style>` tags
5. **Provide fallback content** for optional variables using Mustache inverted sections
6. **Include unsubscribe links** to comply with email regulations
7. **Use descriptive alt text** for images
8. **Test with real data** before deploying to production

## Compliance

These templates include:
- ✅ Unsubscribe links (CAN-SPAM compliance)
- ✅ Physical mailing address
- ✅ Clear sender identification
- ✅ Email preference management links
- ✅ Accessible design with proper contrast ratios

## Support

For questions or issues with email templates:
- Email: support@travelai.com
- Documentation: https://docs.travelai.com/email-templates
- GitHub Issues: https://github.com/travelai/issues

## Version History

- **v1.0.0** (2024-01-15): Initial release with rail, bus, and hotel templates
  - Responsive design
  - Mustache template syntax
  - Full HTML and text versions
  - Comprehensive variable support

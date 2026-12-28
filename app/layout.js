import './globals.css';

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%236FB3E0'/%3E%3Ccircle cx='16' cy='21' r='6.5' fill='%23FFFFFF'/%3E%3Ccircle cx='16' cy='11.5' r='4.5' fill='%23FFFFFF'/%3E%3Ccircle cx='14.4' cy='10.8' r='0.9' fill='%231F2D3A'/%3E%3Ccircle cx='17.6' cy='10.8' r='0.9' fill='%231F2D3A'/%3E%3Cpolygon points='16,12 20,13 16,13.8' fill='%23EA6B2C'/%3E%3C/svg%3E";

export const metadata = {
  title: 'Snow Park — Let It Snow!',
  description: 'A cheerful snowy kids playground game — sweep powder, roll snowballs, and build 2- or 3-ball snowmen.',
  icons: {
    icon: FAVICON,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

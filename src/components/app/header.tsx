
'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FileUp, FileDown, Activity, MessageSquare, Menu, UserCircle, Home } from 'lucide-react';
import { UserNav } from '@/components/app/user-nav';
import { useUser } from '@/firebase';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Logo } from './logo';

/**
 * @fileoverview AppHeader component serves as the main navigation bar for the application.
 * It provides a responsive navigation experience, displaying key links and user actions.
 *
 * Key functionalities:
 * - **Logo and Branding**: Displays the "Chiari Connects" logo, linking to the home page.
 * - **Desktop Navigation**: Shows primary navigation links (Community, Symptom Tracker) on larger screens.
 * - **Mobile Navigation**: On smaller screens, it collapses navigation into a slide-out sheet menu for better usability.
 * - **User Authentication**: Displays a "Sign In" button for unauthenticated users and the UserNav component for logged-in users.
 * - **Placeholder Actions**: Includes "Upload" and "Download" buttons that are part of a legacy design and are currently non-functional.
 *
 * @param {AppHeaderProps} props - The props for the AppHeader component.
 * @param {() => void} props.onUploadClick - Callback function for the placeholder upload button.
 * @param {() => void} props.onDownloadClick - Callback function for the placeholder download button.
 * @param {boolean} [props.showActions=true] - Whether to show the Upload/Download buttons.
 * @returns {React.ReactElement} The responsive header component for the application.
 */

type AppHeaderProps = {
  onUploadClick: () => void;
  onDownloadClick: () => void;
  showActions?: boolean;
};

export function AppHeader({ onUploadClick, onDownloadClick, showActions = true }: AppHeaderProps) {
  const { user } = useUser();
  
  return (
    <header className="flex items-center justify-between pl-2 pr-4 border-b bg-card/60 backdrop-blur-xl sticky top-0 z-50 shadow-sm">
      <div className="flex items-center gap-x-2">
        <Link href="/" className="flex items-center">
           <Logo width={150} height={34} />
        </Link>
        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-2">
            <Button variant="ghost" asChild>
                <Link href="/">
                    <Home className="mr-2 h-4 w-4" />
                    Home
                </Link>
            </Button>
            <Button variant="ghost" asChild>
                <Link href="/discussions">
                    <MessageSquare className="mr-2 h-4 w-4" />
                    Community
                </Link>
            </Button>
            <Button variant="ghost" asChild>
                <Link href="/symptom-tracker">
                    <Activity className="mr-2 h-4 w-4" />
                    Symptom Tracker
                </Link>
            </Button>
        </nav>
      </div>
      
      <div className="flex items-center gap-4">
        {/* Placeholder legacy action buttons */}
        {showActions && (
          <div className="hidden md:flex items-center gap-2">
            <Button variant="outline" onClick={onUploadClick}>
              <FileUp className="mr-2 h-4 w-4" />
              Upload
            </Button>
            <Button onClick={onDownloadClick}>
              <FileDown className="mr-2 h-4 w-4" />
              Download
            </Button>
          </div>
        )}

        {/* Display UserNav if logged in, otherwise a Sign In button */}
        {user ? (
            <UserNav />
        ) : (
             <Button asChild>
                <Link href="/auth">
                  <UserCircle className="mr-2 h-4 w-4" />
                  Sign In
                </Link>
             </Button>
        )}
        
        {/* Mobile Navigation Sheet */}
        <div className="md:hidden">
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon">
                        <Menu className="h-6 w-6" />
                    </Button>
                </SheetTrigger>
                <SheetContent>
                    <SheetHeader className="text-left">
                        <SheetTitle>Navigation</SheetTitle>
                        <SheetDescription>
                            Quickly access other pages in the application.
                        </SheetDescription>
                    </SheetHeader>
                    <nav className="flex flex-col gap-4 mt-8">
                         <Button variant="ghost" asChild className="justify-start">
                            <Link href="/">
                                <Home className="mr-2 h-4 w-4" />
                                Home
                            </Link>
                        </Button>
                         <Button variant="ghost" asChild className="justify-start">
                            <Link href="/discussions">
                                <MessageSquare className="mr-2 h-4 w-4" />
                                Community
                            </Link>
                        </Button>
                        <Button variant="ghost" asChild className="justify-start">
                            <Link href="/symptom-tracker">
                                <Activity className="mr-2 h-4 w-4" />
                                Symptom Tracker
                            </Link>
                        </Button>
                         {/* Placeholder legacy action buttons for mobile */}
                         {showActions && (
                            <>
                                <Button variant="outline" onClick={onUploadClick} className="justify-start">
                                <FileUp className="mr-2 h-4 w-4" />
                                Upload
                                </Button>
                                <Button onClick={onDownloadClick} className="justify-start">
                                <FileDown className="mr-2 h-4 w-4" />
                                Download
                                </Button>
                            </>
                         )}
                    </nav>
                </SheetContent>
            </Sheet>
        </div>
      </div>
    </header>
  );
}

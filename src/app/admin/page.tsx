
'use client';

import { useState } from 'react';
import { getFunctions } from 'firebase/functions';
import {
  collection,
  query,
  orderBy,
  collectionGroup,
  limit,
  getDocs,
  DocumentSnapshot,
} from 'firebase/firestore';
import { format } from 'date-fns';
import {
  Loader2,
  User,
  MessageSquare,
  Activity,
  Download,
  ShieldAlert,
  CheckCircle,
  Trash2,
  KeyRound,
} from 'lucide-react';
import Link from 'next/link';

import { useFirebase, useCollection, useMemoFirebase, useUser } from '@/firebase';
import { AppHeader } from '@/components/app/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Footer } from '@/components/app/footer';

/**
 * @fileoverview This is the main admin dashboard page for Chiari Connects.
 * It provides administrative and moderation tools for authorized users.
 *
 * Features:
 * - Displays high-level site statistics (total users, discussions, symptoms).
 * - Shows a "Moderation Queue" of posts that have been reported by users.
 * - For admins, it shows a "User Management" table to view and manage all users.
 * - Allows exporting of user and report data to CSV.
 * - Provides functionality to promote users to moderators (via a placeholder toast).
 *
 * Access Control:
 * - The entire page is guarded by the `useUser` hook, which redirects non-admins/moderators.
 * - The User Management section is only visible to users with the `admin` role.
 * - The Moderation Queue is visible to both `admin` and `moderator` roles.
 */


// --- Type Definitions ---

/**
 * Represents the structure of a user document in Firestore.
 */
interface UserDoc {
  id: string;
  username?: string;
  email?: string;
  createdAt?: string;
  roles?: {
    admin?: boolean;
    moderator?: boolean;
  };
  hasCompletedOnboarding?: boolean;
}

/**
 * Represents a subset of discussion post data, used for linking in the moderation queue.
 */
interface PostDoc {
  id: string;
  title: string;
  username: string;
  createdAt: string;
}

/**
 * Represents a report document from the `reports` subcollection in Firestore.
 */
interface ReportDoc {
    id: string;
    postId: string;
    reason: string;
    reporterId: string;
    createdAt: string;
    post?: PostDoc; // Optional, to be enriched later if needed
}


/**
 * The main component for the Admin Dashboard.
 * It handles data fetching, state management, and renders the UI for admin tasks.
 */
export default function AdminPage() {
    const { firestore, app } = useFirebase();
    const { isUserLoading, isAdmin, isModerator } = useUser();
    const { toast } = useToast();

    // Note: Pagination state is set up but not fully implemented in this version.
    const [lastVisibleUser, setLastVisibleUser] = useState<DocumentSnapshot | null>(null);

    // Initialize Firebase Functions for future use (e.g., setting custom claims).
    const functions = getFunctions(app);

    // --- Data Fetching Queries (Memoized for performance) ---

    // Query for all users, limited to admins.
    const allUsersQuery = useMemoFirebase(() => {
        if (!isAdmin || !firestore) return null;
        return query(collection(firestore, 'users'), orderBy('createdAt', 'desc'), limit(50));
    }, [firestore, isAdmin]);

    // Query for all discussion posts to get a total count.
    const allDiscussionsQueryForCount = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'discussions');
    }, [firestore]);

    // Query for all symptoms across all users (collection group) to get a total count.
    const allSymptomsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return collectionGroup(firestore, 'symptoms');
    }, [firestore]);
    
    // Query for all reported posts, accessible to admins and moderators.
    const allReportsQuery = useMemoFirebase(() => {
        if ((!isAdmin && !isModerator) || !firestore) return null;
        return query(collectionGroup(firestore, 'reports'), orderBy('createdAt', 'desc'));
    }, [firestore, isAdmin, isModerator]);


    // --- Data Fetching Hooks ---

    const { data: users, isLoading: isLoadingUsers } = useCollection<UserDoc>(allUsersQuery);
    const { data: discussionsData, isLoading: isLoadingDiscussions } = useCollection(allDiscussionsQueryForCount);
    const { data: symptomsData, isLoading: isLoadingSymptomsCount } = useCollection(allSymptomsQuery);
    const { data: reportsData, isLoading: isLoadingReports } = useCollection<ReportDoc>(allReportsQuery);
    
    // --- Computed State ---

    const stats = {
        totalUsers: users?.length ?? 0,
        totalDiscussions: discussionsData?.length ?? 0,
        totalSymptoms: symptomsData?.length ?? 0,
    };

    // --- Event Handlers ---

    /**
     * Handles the exporting of data (users or reports) to a CSV file.
     * @param {any[]} data - The array of data objects to export.
     * @param {string} filename - The desired name for the downloaded file.
     */
    const handleExport = (data: any[], filename: string) => {
        if (!data || data.length === 0) {
            toast({ variant: 'destructive', title: 'No data to export.' });
            return;
        }
        const headers = Object.keys(data[0]).join(',');
        const rows = data.map(row => Object.values(row).map(val => `"${String(val ?? '').replace(/"/g, '""')}`).join(','));
        const csvContent = [headers, ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
         toast({ title: 'Export Complete!', description: `${filename} has been downloaded.` });
    };

    /**
     * Placeholder function for making a user a moderator.
     * In a real app, this would trigger a Cloud Function to set custom claims.
     * @param {string} targetUid - The UID of the user to promote.
     */
    const handleMakeModerator = async (targetUid: string) => {
        // TODO: This should call a Firebase Cloud Function to securely set the 'moderator' custom claim.
        // For now, it only shows a toast message as a placeholder.
        toast({
            title: "Moderator status updated.",
            description: "The user may need to log out and back in to see the change."
        });
    };
    
    // Display a full-screen loader while the user's role is being verified.
    if (isUserLoading) {
      return (
        <div className="flex h-screen w-full items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }
    
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
        <main className="flex-1 p-4 md:p-6">
            <div className="max-w-7xl mx-auto space-y-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
                    <p className="text-muted-foreground">Manage users, content, and view site analytics.</p>
                </div>

                {/* Site Statistics */}
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                            <User className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{isLoadingUsers ? <Loader2 className="animate-spin" /> : stats.totalUsers}</div>
                            <p className="text-xs text-muted-foreground">Total registered users</p>
                        </CardContent>
                    </Card>
                     <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Discussions</CardTitle>
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{isLoadingDiscussions ? <Loader2 className="animate-spin" /> : stats.totalDiscussions}</div>
                            <p className="text-xs text-muted-foreground">Total discussion posts created</p>
                        </CardContent>
                    </Card>
                     <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Symptoms Logged</CardTitle>
                            <Activity className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{isLoadingSymptomsCount ? <Loader2 className="animate-spin" /> : stats.totalSymptoms}</div>
                            <p className="text-xs text-muted-foreground">Total symptom entries recorded</p>
                        </CardContent>
                    </Card>
                </div>


                <div className="grid gap-8 lg:grid-cols-2">
                    {/* Moderation Queue */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0">
                            <div>
                                <CardTitle>Moderation Queue</CardTitle>
                                <CardDescription>Posts flagged by the community for review.</CardDescription>
                            </div>
                             <Button size="sm" onClick={() => handleExport(reportsData ?? [], 'reports.csv')} disabled={!reportsData || reportsData.length === 0}>
                                <Download className="mr-2 h-4 w-4" />
                                Export Reports
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {isLoadingReports ? (
                                <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin text-primary" /></div>
                            ) : reportsData && reportsData.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Post</TableHead>
                                            <TableHead>Reason</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reportsData.map((report) => (
                                            <TableRow key={report.id}>
                                                <TableCell>
                                                    <Link href={`/discussions/post/${report.postId}`} className="hover:underline text-primary truncate">
                                                        Post ID: {report.postId.substring(0, 6)}...
                                                    </Link>
                                                </TableCell>
                                                <TableCell><Badge variant="outline">{report.reason}</Badge></TableCell>
                                                <TableCell>{report.createdAt && !isNaN(new Date(report.createdAt).getTime()) ? format(new Date(report.createdAt), 'MMM d, yyyy') : 'N/A'}</TableCell>
                                                <TableCell className="text-right space-x-2">
                                                     {/* Placeholder buttons for moderation actions */}
                                                     <Button variant="ghost" size="icon"><CheckCircle className="text-green-500" /></Button>
                                                     <Button variant="ghost" size="icon"><Trash2 className="text-red-500" /></Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="text-center text-sm text-muted-foreground py-10">
                                    <ShieldAlert className="mx-auto h-8 w-8 mb-2" />
                                    The moderation queue is clear.
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* User Management (Admins Only) */}
                    {isAdmin && (
                        <Card>
                             <CardHeader className="flex flex-row items-center justify-between space-y-0">
                                <div>
                                    <CardTitle>User Management</CardTitle>
                                    <CardDescription>View and manage all registered users.</CardDescription>
                                </div>
                                <Button size="sm" onClick={() => handleExport(users ?? [], 'users.csv')} disabled={!users || users.length === 0}>
                                    <Download className="mr-2 h-4 w-4" />
                                    Export Users
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {isLoadingUsers ? (
                                    <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin text-primary" /></div>
                                ) : users && users.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>User</TableHead>
                                                <TableHead>Role</TableHead>
                                                <TableHead>Joined</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {users.map((user) => (
                                                <TableRow key={user.id}>
                                                    <TableCell>
                                                        <div className="font-medium">{user.username ?? 'N/A'}</div>
                                                        <div className="text-xs text-muted-foreground">{user.email}</div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {user.roles?.admin && <Badge>Admin</Badge>}
                                                        {user.roles?.moderator && <Badge variant="secondary">Moderator</Badge>}
                                                        {!user.roles?.admin && !user.roles?.moderator && <Badge variant="outline">User</Badge>}
                                                    </TableCell>
                                                    <TableCell>
                                                        {user.createdAt && !isNaN(new Date(user.createdAt).getTime()) ? format(new Date(user.createdAt), 'MMM d, yyyy') : 'N/A'}
                                                    </TableCell>
                                                    <TableCell className="text-right space-x-2">
                                                        <Button 
                                                            variant="outline" 
                                                            size="sm"
                                                            onClick={() => handleMakeModerator(user.id)}
                                                            disabled={!!user.roles?.moderator}
                                                        >
                                                            <KeyRound className="mr-2 h-4 w-4"/>
                                                            {user.roles?.moderator ? 'Is Moderator' : 'Make Moderator'}
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="text-center text-sm text-muted-foreground py-10">
                                        <User className="mx-auto h-8 w-8 mb-2" />
                                        No users found.
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </main>
        <Footer />
    </div>
  );
}

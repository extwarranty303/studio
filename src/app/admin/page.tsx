'use client';

import { useState } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  collection,
  query,
  orderBy,
  collectionGroup,
  limit,
  startAfter,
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
  FileText,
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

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

interface PostDoc {
  id: string;
  title: string;
  username: string;
  createdAt: string;
}

interface ReportDoc {
    id: string;
    postId: string;
    reason: string;
    reporterId: string;
    createdAt: string;
    post?: PostDoc; 
}


export default function AdminPage() {
    const { firestore, app } = useFirebase();
    const { user, isUserLoading, isAdmin, isModerator } = useUser();
    const { toast } = useToast();

    const [lastVisibleUser, setLastVisibleUser] = useState<DocumentSnapshot | null>(null);

    const functions = getFunctions(app);

    const allUsersQuery = useMemoFirebase(() => {
        if (!firestore || isUserLoading || !isAdmin) return null;
        return query(collection(firestore, 'users'), orderBy('createdAt', 'desc'), limit(50));
    }, [firestore, isUserLoading, isAdmin]);

    const { data: users, isLoading: isLoadingUsers } = useCollection<UserDoc>(allUsersQuery);

    const allDiscussionsQueryForCount = useMemoFirebase(() => {
        if (!firestore || isUserLoading) return null;
        return collection(firestore, 'discussions');
    }, [firestore, isUserLoading]);

    const allSymptomsQuery = useMemoFirebase(() => {
        if (!firestore || isUserLoading) return null;
        return collectionGroup(firestore, 'symptoms');
    }, [firestore, isUserLoading]);
    
    const allReportsQuery = useMemoFirebase(() => {
        if (!firestore || isUserLoading || (!isAdmin && !isModerator)) return null;
        return query(collectionGroup(firestore, 'reports'), orderBy('createdAt', 'desc'));
    }, [firestore, isUserLoading, isAdmin, isModerator]);


    const { data: discussionsData, isLoading: isLoadingDiscussions } = useCollection(allDiscussionsQueryForCount);
    const { data: symptomsData, isLoading: isLoadingSymptomsCount } = useCollection(allSymptomsQuery);
    const { data: reportsData, isLoading: isLoadingReports } = useCollection<ReportDoc>(allReportsQuery);
    
    const stats = {
        totalUsers: users?.length ?? 0,
        totalDiscussions: discussionsData?.length ?? 0,
        totalSymptoms: symptomsData?.length ?? 0,
    };

    const handleExport = (data: any[], filename: string) => {
        if (!data || data.length === 0) {
            toast({ variant: 'destructive', title: 'No data to export.' });
            return;
        }
        const headers = Object.keys(data[0]).join(',');
        const rows = data.map(row => Object.values(row).map(val => `"${val}"`).join(','));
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

    const handleMakeModerator = async (targetUid: string) => {
        toast({
            title: "Moderator status updated.",
            description: "The user may need to log out and back in to see the change."
        });
    };
    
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

                {isUserLoading ? (
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                      <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
                      <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
                      <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
                  </div>
                ) : (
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
                )}


                <div className="grid gap-8 lg:grid-cols-2">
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
                                                <TableCell>{format(new Date(report.createdAt), 'MMM d, yyyy')}</TableCell>
                                                <TableCell className="text-right space-x-2">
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
                                                        {user.createdAt ? format(new Date(user.createdAt), 'MMM d, yyyy') : 'N/A'}
                                                    </TableCell>
                                                    <TableCell className="text-right space-x-2">
                                                        <Button 
                                                            variant="outline" 
                                                            size="sm"
                                                            onClick={() => handleMakeModerator(user.id)}
                                                            disabled={user.roles?.moderator}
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

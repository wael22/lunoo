import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ChildPortalPage } from '@/pages/ChildPortalPage';
import { ReaderPage } from '@/pages/ReaderPage';
import { TeacherPortalPage } from '@/pages/TeacherPortalPage';
import { ParentPortalPage } from '@/pages/ParentPortalPage';
import { HandwritingScanPage } from '@/pages/HandwritingScanPage';
import { AdminPage } from '@/pages/AdminPage';
import { AeshPortalPage } from '@/pages/AeshPortalPage';

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/child"
            element={
              <ProtectedRoute allowedRoles={['child', 'parent', 'admin']}>
                <ChildPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reader"
            element={
              <ProtectedRoute>
                <ReaderPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ocr"
            element={
              <ProtectedRoute>
                <HandwritingScanPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/parent"
            element={
              <ProtectedRoute allowedRoles={['parent', 'admin']}>
                <ParentPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher"
            element={
              <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                <TeacherPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/aesh"
            element={
              <ProtectedRoute allowedRoles={['aesh', 'admin']}>
                <AeshPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </BrowserRouter>
  );
};

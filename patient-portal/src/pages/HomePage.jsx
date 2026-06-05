import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Search, Clock, Star, Shield, ArrowRight, CheckCircle } from 'lucide-react';
import { usePatientAuth } from '../contexts/PatientAuthContext';

export const HomePage = () => {
  const { patient, loading } = usePatientAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && patient) {
      navigate('/dashboard', { replace: true });
    }
  }, [patient, loading, navigate]);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="bg-gradient-to-br from-teal-600 via-teal-700 to-teal-900 text-white">
        <div className="max-w-6xl mx-auto px-4 py-20 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-2 text-sm mb-6">
            <Activity className="w-4 h-4" />
            Real-time Queue Management
          </div>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            Skip the Wait.<br />
            <span className="text-teal-200">Track Your Token Live.</span>
          </h1>
          <p className="text-lg text-teal-100 mb-10 max-w-2xl mx-auto">
            Book clinic appointments, track your queue position in real-time, and never spend hours in a waiting room again.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/clinics"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-teal-700 font-semibold rounded-xl hover:bg-teal-50 transition-all shadow-lg hover:shadow-xl"
            >
              <Search className="w-5 h-5" />
              Find a Clinic
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 px-8 py-4 bg-teal-500 text-white font-semibold rounded-xl hover:bg-teal-400 transition-all border border-teal-400"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 max-w-6xl mx-auto px-4">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">How It Works</h2>
        <p className="text-center text-gray-500 mb-12">Three simple steps to a hassle-free clinic visit</p>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: Search,
              title: 'Find Your Clinic',
              desc: 'Search by location, specialty, or doctor name. See clinic ratings and available time slots.',
              color: 'bg-blue-50 text-blue-600',
            },
            {
              icon: Clock,
              title: 'Book an Appointment',
              desc: 'Request your slot in seconds. Get notified when your appointment is confirmed.',
              color: 'bg-teal-50 text-teal-600',
            },
            {
              icon: Activity,
              title: 'Track Live',
              desc: 'Watch your queue position update in real-time. Arrive right when it\'s your turn.',
              color: 'bg-purple-50 text-purple-600',
            },
          ].map(({ icon: Icon, title, desc, color }) => (
            <div key={title} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center mb-4`}>
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl font-bold text-gray-900 mb-6">Why patients love MediQueue</h2>
            {[
              'Real-time queue position updates via SMS & email',
              'No more long waits — know when to arrive',
              'Cancel or reschedule with one click',
              'View doctor profiles and clinic info before visiting',
              'Secure and private patient data',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3 mb-4">
                <CheckCircle className="w-5 h-5 text-teal-600 mt-0.5 shrink-0" />
                <p className="text-gray-600">{item}</p>
              </div>
            ))}
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 mt-6 px-6 py-3 bg-teal-600 text-white font-medium rounded-xl hover:bg-teal-700 transition-colors"
            >
              Create Free Account <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Clock, label: 'Avg wait saved', value: '45 min' },
              { icon: Star, label: 'Patient rating', value: '4.8 / 5' },
              { icon: Shield, label: 'Secure & private', value: '100%' },
              { icon: Activity, label: 'Live tracking', value: 'Real-time' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 text-center">
                <Icon className="w-6 h-6 text-teal-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 text-center">
        <div className="max-w-2xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Ready to save time at your next clinic visit?</h2>
          <p className="text-gray-500 mb-8">Join thousands of patients already using MediQueue.</p>
          <Link
            to="/clinics"
            className="inline-flex items-center gap-2 px-8 py-4 bg-teal-600 text-white font-semibold rounded-xl hover:bg-teal-700 transition-all shadow-lg"
          >
            <Search className="w-5 h-5" />
            Find a Clinic Near You
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 py-8 text-center text-sm text-gray-400">
        <p>© 2025 MediQueue. All rights reserved.</p>
      </footer>
    </div>
  );
};

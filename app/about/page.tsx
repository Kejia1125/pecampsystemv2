"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import {
  Users,
  Target,
  Award,
  Lightbulb,
  Heart,
  ArrowRight,
  CheckCircle,
} from "lucide-react"

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 to-background py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              About <span className="text-primary">PECAMP</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-[#495057] dark:text-muted-foreground">
              Society of Information Retrieval and Knowledge Management Malaysia
              (Persatuan Capaian Maklumat dan Pengurusan Pengetahuan), founded in 2006.
            </p>
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
              <CardContent className="pt-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                  <Target className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-bold mb-4">Our Mission</h2>
                <p className="text-muted-foreground">
                  To sustain professional interest in information retrieval and knowledge management,
                  support training and research, and give members a channel to cooperate and share knowledge.
                </p>
              </CardContent>
            </Card>

            <Card className="border-secondary/20 bg-gradient-to-br from-secondary/5 to-transparent">
              <CardContent className="pt-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-secondary/10 text-secondary mb-4">
                  <Lightbulb className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-bold mb-4">Our Vision</h2>
                <p className="text-muted-foreground">
                  A recognised Malaysian society for academicians and professionals in information
                  retrieval, knowledge management, and data science.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="py-16 bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold">Our Core Values</h2>
            <p className="mt-4 text-muted-foreground">The principles that guide everything we do</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {coreValues.map((value) => (
              <Card key={value.title} className="text-center">
                <CardContent className="pt-6">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-4">
                    <value.icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-semibold mb-2">{value.title}</h3>
                  <p className="text-sm text-muted-foreground">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 items-center">
            <div>
              <h2 className="text-3xl font-bold mb-6">Member Benefits</h2>
              <p className="text-muted-foreground mb-8">
                Join PECAMP and unlock exclusive benefits designed to accelerate your professional growth and connect you with industry leaders.
              </p>
              <ul className="space-y-4">
                {benefits.map((benefit, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <CheckCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Button asChild size="lg">
                  <Link href="/register">
                    Become a Member
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-primary">500+</p>
                  <p className="text-sm text-muted-foreground mt-1">Active Members</p>
                </CardContent>
              </Card>
              <Card className="bg-secondary/5 border-secondary/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-secondary">50+</p>
                  <p className="text-sm text-muted-foreground mt-1">Events per Year</p>
                </CardContent>
              </Card>
              <Card className="bg-secondary/5 border-secondary/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-secondary">15+</p>
                  <p className="text-sm text-muted-foreground mt-1">Years of Service</p>
                </CardContent>
              </Card>
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-primary">100+</p>
                  <p className="text-sm text-muted-foreground mt-1">Industry Partners</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-r from-primary/10 to-secondary/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Join Our Community?</h2>
          <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
            Take the first step towards professional excellence. Register today and become part of a thriving community of professionals.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/register">Register Now</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/#activities">View Activities</Link>
            </Button>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}

const coreValues = [
  { title: "Excellence", description: "Striving for the highest standards in all we do", icon: Award },
  { title: "Collaboration", description: "Working together to achieve common goals", icon: Users },
  { title: "Innovation", description: "Embracing new ideas and technologies", icon: Lightbulb },
  { title: "Integrity", description: "Acting with honesty and transparency", icon: Heart },
]

const benefits = [
  "Access to exclusive industry events and workshops",
  "Networking opportunities with industry professionals",
  "Professional development and training programs",
  "Official membership certificate and credentials",
  "Member-only forum discussions and resources",
  "Discounts on conferences and seminars",
  "Career development support and mentorship",
  "Access to industry reports and publications",
]

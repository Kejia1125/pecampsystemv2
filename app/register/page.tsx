"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Eye, EyeOff, UserPlus, Check, Upload, Banknote } from "lucide-react"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { toast } from "sonner"
import { getRegistrationMembershipOptions } from "@/lib/membership-config"
import { BANK_PAYMENT_INFO } from "@/lib/payment-config"
import { OrganisationField } from "@/components/organisation-field"
import {
  getPasswordPolicyError,
  PASSWORD_POLICY_HINT,
} from "@/lib/password-policy"

export default function RegisterPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [acceptTerms, setAcceptTerms] = React.useState(false)
  const [formData, setFormData] = React.useState({
    fullName: "",
    icPassport: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    occupation: "",
    company: "",
    membershipType: "",
    university: "",
    programmeOfStudy: "",
    fieldOfStudy: "",
    academicQualifications: "",
    professionalBackground: "",
    fieldOfExpertise: "",
    password: "",
    confirmPassword: "",
  })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [proofFile, setProofFile] = React.useState<File | null>(null)
  const [studentProofFile, setStudentProofFile] = React.useState<File | null>(null)
  const [paymentRemarks, setPaymentRemarks] = React.useState("")
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const studentProofInputRef = React.useRef<HTMLInputElement>(null)

  const membershipOptions = getRegistrationMembershipOptions()
  const selectedMembership = membershipOptions.find(
    (option) => option.value === formData.membershipType
  )
  const isLifetime = formData.membershipType === "lifetime"

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.fullName.trim()) {
      newErrors.fullName = "Full name is required"
    }
    
    if (!formData.icPassport.trim()) {
      newErrors.icPassport = "IC/Passport Number is required"
    } else if (formData.icPassport.length < 6) {
      newErrors.icPassport = "Please enter a valid IC/Passport Number"
    }
    
    if (!formData.email) {
      newErrors.email = "Email is required"
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please enter a valid email"
    }
    
    if (!formData.phone) {
      newErrors.phone = "Phone number is required"
    }
    
    if (!formData.dateOfBirth) {
      newErrors.dateOfBirth = "Date of birth is required"
    }
    
    if (!formData.gender) {
      newErrors.gender = "Please select your gender"
    }
    
    if (!formData.occupation.trim()) {
      newErrors.occupation = "Occupation is required"
    }
    
    if (formData.membershipType !== "student" && !formData.company.trim()) {
      newErrors.company = "Organisation is required"
    }
    
    if (!formData.membershipType) {
      newErrors.membershipType = "Please select a membership type"
    }
    
    if (!formData.password) {
      newErrors.password = "Password is required"
    } else {
      const passwordError = getPasswordPolicyError(formData.password)
      if (passwordError) newErrors.password = passwordError
    }
    
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password"
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match"
    }
    
    if (!acceptTerms) {
      newErrors.terms = "You must accept the terms and conditions"
    }

    if (formData.membershipType && !proofFile) {
      newErrors.proofOfPayment = "Proof of payment is required"
    }
    if (formData.membershipType === "student" && !studentProofFile) {
      newErrors.studentProof = "Student status proof is required"
    }
    if (formData.membershipType === "student") {
      if (!formData.university.trim()) newErrors.university = "University is required"
      if (!formData.programmeOfStudy.trim()) {
        newErrors.programmeOfStudy = "Programme of study is required"
      }
      if (!formData.fieldOfStudy.trim()) {
        newErrors.fieldOfStudy = "Relevant field of study is required"
      }
    } else if (formData.membershipType) {
      if (!formData.academicQualifications.trim()) {
        newErrors.academicQualifications = "Academic qualifications are required"
      }
      if (!formData.professionalBackground.trim()) {
        newErrors.professionalBackground = "Professional background is required"
      }
      if (!formData.fieldOfExpertise.trim()) {
        newErrors.fieldOfExpertise = "Relevant field of expertise is required"
      }
    }

    if (proofFile) {
      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
      ]
      const allowedExt = [".pdf", ".jpg", ".jpeg", ".png"]
      const ext = proofFile.name.slice(proofFile.name.lastIndexOf(".")).toLowerCase()
      if (!allowedTypes.includes(proofFile.type) || !allowedExt.includes(ext)) {
        newErrors.proofOfPayment = "Accepted formats: PDF, JPG, PNG"
      }
      if (proofFile.size > 5 * 1024 * 1024) {
        newErrors.proofOfPayment = "File size must be less than 5MB"
      }
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) return

    setIsLoading(true)
    
    try {
      const payload = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        if (key === "confirmPassword") return
        if (key === "company" && formData.membershipType === "student") {
          payload.append("company", formData.university.trim())
          return
        }
        payload.append(key, value)
      })
      if (proofFile) payload.append("proofOfPayment", proofFile)
      if (studentProofFile) payload.append("studentProof", studentProofFile)
      if (paymentRemarks.trim()) payload.append("paymentRemarks", paymentRemarks.trim())

      const res = await fetch("/api/register", {
        method: "POST",
        body: payload,
      })
      const data = await res.json()

      if (!res.ok) {
        if (data.fields && typeof data.fields === "object") {
          setErrors((current) => ({
            ...current,
            ...data.fields,
          }))
        }
        toast.error(data.error ?? "Registration failed")
        return
      }

      toast.success("Application submitted!", {
        description: "Your application and proof of payment have been received.",
      })

      router.push(data.redirectUrl)
    } catch {
      toast.error("Registration failed. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const membershipBenefits = [
    "Access to exclusive events and workshops",
    "Networking opportunities with professionals",
    "Downloadable membership certificate",
    "Forum participation and discussions",
    "Direct messaging with other members",
  ]

  const membershipTypes = membershipOptions.map((option) => ({
    name: option.label.replace(" (Annual)", ""),
    fee: option.fee.toString(),
    category: option.category,
  }))

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />

      <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] p-4 py-10 dark:bg-muted/40">
        <div className="w-full max-w-5xl">

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Registration Form */}
            <Card className="lg:col-span-3 border-border/50 shadow-lg">
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-2xl font-bold">Member Registration</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Personal Information Section */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Personal Information</h3>
                    
                    {/* Full Name */}
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full Name *</Label>
                      <Input
                        id="fullName"
                        placeholder="Enter your full name"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        className={errors.fullName ? "border-destructive" : ""}
                      />
                      {errors.fullName && (
                        <p className="text-sm text-destructive">{errors.fullName}</p>
                      )}
                    </div>

                    {/* IC/Passport Number */}
                    <div className="space-y-2">
                      <Label htmlFor="icPassport">IC/Passport Number *</Label>
                      <Input
                        id="icPassport"
                        placeholder="e.g., 900101-01-1234"
                        value={formData.icPassport}
                        onChange={(e) => setFormData({ ...formData, icPassport: e.target.value })}
                        className={errors.icPassport ? "border-destructive" : ""}
                      />
                      {errors.icPassport && (
                        <p className="text-sm text-destructive">{errors.icPassport}</p>
                      )}
                    </div>

                    {/* Email */}
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address *</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={errors.email ? "border-destructive" : ""}
                      />
                      {errors.email && (
                        <p className="text-sm text-destructive">{errors.email}</p>
                      )}
                    </div>

                    {/* Phone */}
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="+60 12 345 6789"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className={errors.phone ? "border-destructive" : ""}
                      />
                      {errors.phone && (
                        <p className="text-sm text-destructive">{errors.phone}</p>
                      )}
                    </div>

                    {/* Date of Birth and Gender Row */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                        <Input
                          id="dateOfBirth"
                          type="date"
                          value={formData.dateOfBirth}
                          onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                          className={errors.dateOfBirth ? "border-destructive" : ""}
                        />
                        {errors.dateOfBirth && (
                          <p className="text-sm text-destructive">{errors.dateOfBirth}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="gender">Gender *</Label>
                        <Select
                          value={formData.gender}
                          onValueChange={(value) => setFormData({ ...formData, gender: value })}
                        >
                          <SelectTrigger 
                            id="gender"
                            className={errors.gender ? "border-destructive" : ""}
                          >
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                          </SelectContent>
                        </Select>
                        {errors.gender && (
                          <p className="text-sm text-destructive">{errors.gender}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Professional Information Section */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Professional Information</h3>
                    
                    {/* Occupation and Company Row */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="occupation">Occupation *</Label>
                        <Input
                          id="occupation"
                          placeholder="e.g., Software Engineer"
                          value={formData.occupation}
                          onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                          className={errors.occupation ? "border-destructive" : ""}
                        />
                        {errors.occupation && (
                          <p className="text-sm text-destructive">{errors.occupation}</p>
                        )}
                      </div>
                      {formData.membershipType !== "student" && (
                        <OrganisationField
                          id="company"
                          value={formData.company}
                          onChange={(company) => setFormData({ ...formData, company })}
                          error={errors.company}
                        />
                      )}
                    </div>
                  </div>

                  {/* Membership Type */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Membership</h3>
                    <div className="space-y-2">
                      <Label htmlFor="membershipType">Membership Type *</Label>
                      <Select
                        value={formData.membershipType}
                        onValueChange={(value) => setFormData({ ...formData, membershipType: value })}
                      >
                        <SelectTrigger 
                          id="membershipType"
                          className={errors.membershipType ? "border-destructive" : ""}
                        >
                          <SelectValue placeholder="Select membership type" />
                        </SelectTrigger>
                        <SelectContent>
                          {membershipOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label} (RM{option.fee})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.membershipType && (
                        <p className="text-sm text-destructive">{errors.membershipType}</p>
                      )}
                      {formData.membershipType === "student" && (
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="university">University *</Label>
                            <Input
                              id="university"
                              value={formData.university}
                              onChange={(e) =>
                                setFormData({ ...formData, university: e.target.value })
                              }
                              className={errors.university ? "border-destructive" : ""}
                            />
                            {errors.university && (
                              <p className="text-sm text-destructive">{errors.university}</p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="programmeOfStudy">Programme of Study *</Label>
                            <Input
                              id="programmeOfStudy"
                              value={formData.programmeOfStudy}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  programmeOfStudy: e.target.value,
                                })
                              }
                              className={errors.programmeOfStudy ? "border-destructive" : ""}
                            />
                            {errors.programmeOfStudy && (
                              <p className="text-sm text-destructive">
                                {errors.programmeOfStudy}
                              </p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="fieldOfStudy">Relevant Field of Study *</Label>
                            <Input
                              id="fieldOfStudy"
                              value={formData.fieldOfStudy}
                              onChange={(e) =>
                                setFormData({ ...formData, fieldOfStudy: e.target.value })
                              }
                              className={errors.fieldOfStudy ? "border-destructive" : ""}
                            />
                            {errors.fieldOfStudy && (
                              <p className="text-sm text-destructive">{errors.fieldOfStudy}</p>
                            )}
                          </div>
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="studentProof">Student Status Proof *</Label>
                            <p className="text-xs text-muted-foreground">
                              Upload a student card or enrolment letter (PDF, JPG, or PNG). You can update this later from your profile.
                            </p>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <input
                                ref={studentProofInputRef}
                                id="studentProof"
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                className="hidden"
                                onChange={(e) => {
                                  setStudentProofFile(e.target.files?.[0] ?? null)
                                  if (errors.studentProof) {
                                    setErrors((prev) => ({ ...prev, studentProof: "" }))
                                  }
                                }}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => studentProofInputRef.current?.click()}
                              >
                                <Upload className="mr-2 h-4 w-4" />
                                Choose File
                              </Button>
                              <span className="text-sm text-muted-foreground">
                                {studentProofFile ? studentProofFile.name : "No file selected"}
                              </span>
                            </div>
                            {errors.studentProof && (
                              <p className="text-sm text-destructive">{errors.studentProof}</p>
                            )}
                          </div>
                        </div>
                      )}
                      {formData.membershipType && formData.membershipType !== "student" && (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="academicQualifications">
                              Academic Qualifications *
                            </Label>
                            <Textarea
                              id="academicQualifications"
                              rows={3}
                              value={formData.academicQualifications}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  academicQualifications: e.target.value,
                                })
                              }
                              className={
                                errors.academicQualifications ? "border-destructive" : ""
                              }
                            />
                            {errors.academicQualifications && (
                              <p className="text-sm text-destructive">
                                {errors.academicQualifications}
                              </p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="professionalBackground">
                              Professional Background *
                            </Label>
                            <Textarea
                              id="professionalBackground"
                              rows={3}
                              value={formData.professionalBackground}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  professionalBackground: e.target.value,
                                })
                              }
                              className={
                                errors.professionalBackground ? "border-destructive" : ""
                              }
                            />
                            {errors.professionalBackground && (
                              <p className="text-sm text-destructive">
                                {errors.professionalBackground}
                              </p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="fieldOfExpertise">
                              Relevant Field of Expertise *
                            </Label>
                            <Input
                              id="fieldOfExpertise"
                              value={formData.fieldOfExpertise}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  fieldOfExpertise: e.target.value,
                                })
                              }
                              className={errors.fieldOfExpertise ? "border-destructive" : ""}
                            />
                            {errors.fieldOfExpertise && (
                              <p className="text-sm text-destructive">
                                {errors.fieldOfExpertise}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                      {selectedMembership && (
                        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
                          <div className="flex items-center gap-2 font-medium text-primary">
                            <Banknote className="h-4 w-4" />
                            Membership Fee: RM{selectedMembership.fee}
                          </div>
                          {isLifetime && (
                            <p className="mt-2 text-muted-foreground">
                              Payment of RM300 is required before your Lifetime Membership application can be processed.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {selectedMembership && (
                    <div className="space-y-4 pt-4 border-t">
                      <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                        Payment Information
                      </h3>
                      <div className="rounded-lg border bg-muted/30 p-4 space-y-2 text-sm">
                        <p className="font-medium">Payment can be made to the following account:</p>
                        <div className="space-y-1 text-muted-foreground">
                          <p>
                            <span className="font-medium text-foreground">Account Name:</span>{" "}
                            {BANK_PAYMENT_INFO.accountName}
                          </p>
                          <p>
                            <span className="font-medium text-foreground">Bank:</span>{" "}
                            {BANK_PAYMENT_INFO.bank}
                          </p>
                          <p>
                            <span className="font-medium text-foreground">Account Number:</span>{" "}
                            {BANK_PAYMENT_INFO.accountNumber}
                          </p>
                          <p className="pt-1 font-medium text-primary">
                            Amount to Pay: RM{selectedMembership.fee}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="proofOfPayment">Upload Proof of Payment (Required) *</Label>
                        <p className="text-xs text-muted-foreground">
                          Upload your proof of payment after making payment (accepted formats: PDF, JPG, PNG)
                        </p>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            ref={fileInputRef}
                            id="proofOfPayment"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null
                              setProofFile(file)
                              if (errors.proofOfPayment) {
                                setErrors((prev) => ({ ...prev, proofOfPayment: "" }))
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Upload className="mr-2 h-4 w-4" />
                            Choose File
                          </Button>
                          <span className="text-sm text-muted-foreground">
                            {proofFile ? proofFile.name : "No file selected"}
                          </span>
                        </div>
                        {errors.proofOfPayment && (
                          <p className="text-sm text-destructive">{errors.proofOfPayment}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="paymentRemarks">Payment Remarks</Label>
                        <Textarea
                          id="paymentRemarks"
                          placeholder="e.g. Payment made via CIMB on 02/06/2026. Reference number ABC123."
                          value={paymentRemarks}
                          onChange={(e) => setPaymentRemarks(e.target.value)}
                          rows={3}
                        />
                      </div>
                    </div>
                  )}

                  {/* Account Information Section */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Account Information</h3>
                    
                    {/* Password Row */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="password">Password *</Label>
                        <div className="relative">
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="Min. 8 characters"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            className={errors.password ? "border-destructive pr-10" : "pr-10"}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">{PASSWORD_POLICY_HINT}</p>
                        {errors.password && (
                          <p className="text-sm text-destructive">{errors.password}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirm Password *</Label>
                        <div className="relative">
                          <Input
                            id="confirmPassword"
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Confirm password"
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                            className={errors.confirmPassword ? "border-destructive pr-10" : "pr-10"}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                        {errors.confirmPassword && (
                          <p className="text-sm text-destructive">{errors.confirmPassword}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Terms */}
                  <div className="space-y-2 pt-4 border-t">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="terms"
                        checked={acceptTerms}
                        onCheckedChange={(checked) => setAcceptTerms(checked as boolean)}
                        className={errors.terms ? "border-destructive" : ""}
                      />
                      <Label htmlFor="terms" className="text-sm leading-tight cursor-pointer">
                        I agree to the{" "}
                        <Link
                          href="/terms"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          Terms of Service
                        </Link>{" "}
                        and{" "}
                        <Link
                          href="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          Privacy Policy
                        </Link>
                      </Label>
                    </div>
                    {errors.terms && (
                      <p className="text-sm text-destructive">{errors.terms}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <Button 
                    type="submit" 
                    className="w-full" 
                    size="lg"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        Submitting...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <UserPlus className="h-4 w-4" />
                        Submit Application
                      </span>
                    )}
                  </Button>
                </form>

                {/* Login Link */}
                <div className="mt-6 text-center text-sm">
                  <span className="text-muted-foreground">Already have an account? </span>
                  <Link href="/login" className="text-primary font-medium hover:underline">
                    Sign in
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Benefits Card */}
            <Card className="lg:col-span-2 border-border/50 shadow-lg h-fit">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg">Membership Benefits</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {membershipBenefits.map((benefit, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-0.5">
                        <Check className="h-3 w-3" />
                      </div>
                      <span className="text-sm text-muted-foreground">{benefit}</span>
                    </li>
                  ))}
                </ul>

                {/* Membership Types */}
                <div className="mt-6 pt-6 border-t space-y-3">
                  <h4 className="font-medium text-sm">Membership Types</h4>
                  <div className="text-sm">
                    <div className="grid grid-cols-3 gap-2 pb-2 border-b text-xs font-medium text-muted-foreground">
                      <span>Type</span>
                      <span className="text-right">Fee (RM)</span>
                      <span className="text-right">Category</span>
                    </div>
                    <div className="space-y-2 pt-2">
                      {membershipTypes.map((type) => (
                        <div key={type.name} className="grid grid-cols-3 gap-2">
                          <span className="text-muted-foreground">{type.name}</span>
                          <span className="text-right font-medium">{type.fee}</span>
                          <span className="text-right font-medium">{type.category}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Footer */}
      <SiteFooter />
    </div>
  )
}

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/components/ui/use-toast'
import { 
  User, 
  Mail, 
  Building, 
  MapPin, 
  Calendar, 
  Activity,
  Settings,
  Camera,
  Save,
  Edit,
  Award,
  BarChart3,
  FileText,
  MessageSquare
} from 'lucide-react'

interface UserProfile {
  id: string
  firstName: string
  lastName: string
  email: string
  organization: string
  role: string
  location: string
  bio: string
  joinedAt: Date
  avatar?: string
  stats: {
    reportsGenerated: number
    chatSessions: number
    dataUploaded: number
    analysisCompleted: number
  }
  achievements: string[]
  recentActivity: Array<{
    id: string
    type: 'report' | 'chat' | 'upload' | 'analysis'
    description: string
    timestamp: Date
  }>
}

const Profile: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>({
    id: '1',
    firstName: 'Dr. Sarah',
    lastName: 'Johnson',
    email: 'sarah.johnson@oceanresearch.org',
    organization: 'Ocean Research Institute',
    role: 'Marine Data Scientist',
    location: 'Woods Hole, MA',
    bio: 'Passionate oceanographer specializing in ARGO float data analysis and climate research. 15+ years experience in marine data science.',
    joinedAt: new Date('2023-01-15'),
    avatar: '',
    stats: {
      reportsGenerated: 47,
      chatSessions: 156,
      dataUploaded: 23,
      analysisCompleted: 89
    },
    achievements: [
      'First Report Generated',
      'Data Explorer',
      'Analytics Expert',
      'Power User',
      'Indian Ocean Specialist'
    ],
    recentActivity: [
      {
        id: '1',
        type: 'report',
        description: 'Generated comprehensive Indian Ocean analysis report',
        timestamp: new Date('2024-01-20T10:30:00')
      },
      {
        id: '2',
        type: 'chat',
        description: 'Started AI chat session about temperature trends',
        timestamp: new Date('2024-01-19T15:45:00')
      },
      {
        id: '3',
        type: 'upload',
        description: 'Uploaded NetCDF file: argo_indian_ocean_2024.nc',
        timestamp: new Date('2024-01-18T09:15:00')
      },
      {
        id: '4',
        type: 'analysis',
        description: 'Completed salinity analysis for Bay of Bengal',
        timestamp: new Date('2024-01-17T14:20:00')
      }
    ]
  })

  const [isEditing, setIsEditing] = useState(false)
  const [editedProfile, setEditedProfile] = useState(profile)
  const { toast } = useToast()

  useEffect(() => {
    // Load profile from localStorage
    const savedProfile = localStorage.getItem('floatchat-user-profile')
    if (savedProfile) {
      const parsed = JSON.parse(savedProfile)
      setProfile(prev => ({ ...prev, ...parsed }))
      setEditedProfile(prev => ({ ...prev, ...parsed }))
    }
  }, [])

  const handleSave = () => {
    setProfile(editedProfile)
    localStorage.setItem('floatchat-user-profile', JSON.stringify(editedProfile))
    setIsEditing(false)
    
    toast({
      title: 'Profile Updated',
      description: 'Your profile has been saved successfully.',
    })
  }

  const handleCancel = () => {
    setEditedProfile(profile)
    setIsEditing(false)
  }

  const handleInputChange = (field: keyof UserProfile, value: any) => {
    setEditedProfile(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'report':
        return <FileText className="h-4 w-4 text-blue-500" />
      case 'chat':
        return <MessageSquare className="h-4 w-4 text-green-500" />
      case 'upload':
        return <Activity className="h-4 w-4 text-purple-500" />
      case 'analysis':
        return <BarChart3 className="h-4 w-4 text-orange-500" />
      default:
        return <Activity className="h-4 w-4 text-gray-500" />
    }
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <User className="h-8 w-8 text-ocean-600" />
          <div>
            <h1 className="text-3xl font-bold text-foreground">Profile</h1>
            <p className="text-muted-foreground">Manage your account and preferences</p>
          </div>
        </div>
        
        <div className="flex space-x-2">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave}>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Your personal and professional details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-4">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={profile.avatar} />
                  <AvatarFallback className="text-lg">
                    {getInitials(profile.firstName, profile.lastName)}
                  </AvatarFallback>
                </Avatar>
                {isEditing && (
                  <Button variant="outline" size="sm">
                    <Camera className="h-4 w-4 mr-2" />
                    Change Photo
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  {isEditing ? (
                    <Input
                      id="firstName"
                      value={editedProfile.firstName}
                      onChange={(e) => handleInputChange('firstName', e.target.value)}
                    />
                  ) : (
                    <p className="text-sm font-medium">{profile.firstName}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  {isEditing ? (
                    <Input
                      id="lastName"
                      value={editedProfile.lastName}
                      onChange={(e) => handleInputChange('lastName', e.target.value)}
                    />
                  ) : (
                    <p className="text-sm font-medium">{profile.lastName}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                {isEditing ? (
                  <Input
                    id="email"
                    type="email"
                    value={editedProfile.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                  />
                ) : (
                  <div className="flex items-center space-x-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm">{profile.email}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization</Label>
                  {isEditing ? (
                    <Input
                      id="organization"
                      value={editedProfile.organization}
                      onChange={(e) => handleInputChange('organization', e.target.value)}
                    />
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Building className="h-4 w-4 text-muted-foreground" />
                      <p className="text-sm">{profile.organization}</p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  {isEditing ? (
                    <Input
                      id="role"
                      value={editedProfile.role}
                      onChange={(e) => handleInputChange('role', e.target.value)}
                    />
                  ) : (
                    <p className="text-sm font-medium">{profile.role}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                {isEditing ? (
                  <Input
                    id="location"
                    value={editedProfile.location}
                    onChange={(e) => handleInputChange('location', e.target.value)}
                  />
                ) : (
                  <div className="flex items-center space-x-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm">{profile.location}</p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                {isEditing ? (
                  <Textarea
                    id="bio"
                    value={editedProfile.bio}
                    onChange={(e) => handleInputChange('bio', e.target.value)}
                    rows={3}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">{profile.bio}</p>
                )}
              </div>

              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Joined {profile.joinedAt.toLocaleDateString()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Activity className="h-5 w-5" />
                <span>Recent Activity</span>
              </CardTitle>
              <CardDescription>
                Your latest actions in FloatChat
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {profile.recentActivity.map((activity, index) => (
                  <div key={activity.id}>
                    <div className="flex items-start space-x-3">
                      {getActivityIcon(activity.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{activity.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {activity.timestamp.toLocaleDateString()} at {activity.timestamp.toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    {index < profile.recentActivity.length - 1 && <Separator className="mt-4" />}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Statistics */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="h-5 w-5" />
                <span>Statistics</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-ocean-600">{profile.stats.reportsGenerated}</p>
                  <p className="text-xs text-muted-foreground">Reports Generated</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{profile.stats.chatSessions}</p>
                  <p className="text-xs text-muted-foreground">Chat Sessions</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-purple-600">{profile.stats.dataUploaded}</p>
                  <p className="text-xs text-muted-foreground">Files Uploaded</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-orange-600">{profile.stats.analysisCompleted}</p>
                  <p className="text-xs text-muted-foreground">Analysis Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Achievements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Award className="h-5 w-5" />
                <span>Achievements</span>
              </CardTitle>
              <CardDescription>
                Your milestones and accomplishments
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {profile.achievements.map((achievement, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <Award className="h-4 w-4 text-yellow-500" />
                    <Badge variant="secondary" className="text-xs">
                      {achievement}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Settings className="h-5 w-5" />
                <span>Quick Actions</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start">
                <Settings className="h-4 w-4 mr-2" />
                Account Settings
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <FileText className="h-4 w-4 mr-2" />
                Export Data
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Activity className="h-4 w-4 mr-2" />
                Activity Log
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default Profile

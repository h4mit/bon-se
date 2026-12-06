require 'xcodeproj'

project_path = File.join(__dir__, 'App.xcodeproj')
project = Xcodeproj::Project.open(project_path)
target = project.targets.first

group = project.main_group.find_subpath('App', true)
file1 = group.new_file('AppUILibraryPlugin.swift')
file2 = group.new_file('AppUILibraryPlugin.m')

target.add_file_references([file1, file2])

project.save

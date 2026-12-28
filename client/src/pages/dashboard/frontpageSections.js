// What can be edited in each frontpage section. Field names match
// server/models/FrontpageSettings.js; 'codeInput.label' is a nested field.
const text = (name, label, props) => ({ type: 'text', name, label, ...props });
const long = (name, label, props) => ({ type: 'textarea', name, label, ...props });
const color = (name, label, fallback) => ({ type: 'color', name, label, fallback });

const headingStyle = [
  color('headingColor', 'Heading', '#ffffff'),
  color('headingStrokeColor', 'Heading outline', '#000000'),
];
const headingLayout = [
  { type: 'icon', name: 'icon', label: 'Heading icon' },
  { type: 'align', name: 'textAlign', label: 'Text alignment' },
  {
    type: 'number',
    name: 'headingStrokeWidth',
    label: 'Heading outline thickness',
    min: 0,
    max: 10,
    hint: 'In pixels. 0 turns the outline off.',
  },
];

export const SECTIONS = [
  {
    key: 'slider',
    label: 'Top slider',
    description: 'Images and videos at the top of the page. They change every 5 seconds.',
    media: true,
  },
  {
    key: 'happyViewsSection',
    label: 'Happy Views',
    description: 'Where visitors enter a film or gallery code.',
    content: [
      {
        title: 'Heading',
        fields: [text('heading', 'Heading'), long('description', 'Description')],
      },
      {
        title: 'Code box',
        fields: [
          text('codeInput.label', 'Label above the box'),
          text('codeInput.placeholder', 'Text inside the empty box'),
        ],
      },
    ],
    design: [
      {
        title: 'Colors',
        colors: true,
        fields: [
          color('backgroundColor', 'Background', '#ff8c00'),
          color('textColor', 'Text', '#ffffff'),
          ...headingStyle,
          color('codeInput.labelColor', 'Code label', '#000000'),
          color('buttonBackgroundColor', 'Button', '#ca0806'),
          color('buttonTextColor', 'Button text', '#ffffff'),
        ],
      },
      { title: 'Layout', fields: headingLayout },
    ],
  },
  {
    key: 'bannerSection',
    label: 'Banner',
    description: 'A second slider in the middle of the page.',
    media: true,
  },
  {
    key: 'happyTeamSection',
    label: 'Happy Team',
    description: 'Invites team members to log in or sign up.',
    content: [
      {
        title: 'Heading',
        fields: [text('leftText', 'Heading'), long('description', 'Description')],
      },
      {
        title: 'Buttons',
        fields: [text('loginText', 'Login button'), text('signupText', 'Signup button')],
      },
    ],
    design: [
      {
        title: 'Colors',
        colors: true,
        fields: [
          color('backgroundColor', 'Background', '#15171e'),
          color('textColor', 'Text', '#ffffff'),
          ...headingStyle,
          color('loginButtonBackgroundColor', 'Login button', '#ca0806'),
          color('loginButtonTextColor', 'Login button text', '#ffffff'),
          color('signupButtonBackgroundColor', 'Signup button', '#ca0806'),
          color('signupButtonTextColor', 'Signup button text', '#ffffff'),
        ],
      },
      { title: 'Layout', fields: headingLayout },
    ],
  },
  {
    key: 'footerSection',
    label: 'Footer',
    description: 'Contact details and the hire form.',
    content: [
      {
        title: 'About',
        fields: [text('siteName', 'Name'), long('description', 'Description')],
      },
      {
        title: 'Contact',
        description: 'Leave a field empty to hide it.',
        fields: [
          text('phone', 'Phone', { inputType: 'tel' }),
          text('email', 'Email', { inputType: 'email' }),
          text('location', 'Location'),
        ],
      },
      {
        title: 'Hire form',
        fields: [
          text('formTitle', 'Form title'),
          long('roles', 'Roles to choose from', { list: true, hint: 'One per line.' }),
          text('formButtonText', 'Button'),
        ],
      },
      {
        title: 'Copyright',
        fields: [text('copyrightText', 'Copyright line')],
      },
    ],
    design: [
      {
        title: 'Footer colors',
        colors: true,
        fields: [
          color('backgroundColor', 'Background', '#1a1a1a'),
          color('textColor', 'Text', '#ffffff'),
          color('siteNameColor', 'Name', '#ffffff'),
          color('descriptionColor', 'Description', '#ffffff'),
          color('contactTextColor', 'Contact text', '#ffffff'),
          color('contactIconColor', 'Contact icons', '#ca0806'),
          color('copyrightTextColor', 'Copyright text', '#ffffff'),
          color('copyrightBorderColor', 'Copyright line', '#333333'),
        ],
      },
      {
        title: 'Form colors',
        colors: true,
        fields: [
          color('formTitleColor', 'Title', '#ffffff'),
          color('formBackgroundColor', 'Form background', '#262626'),
          color('formBorderColor', 'Form border', '#444444'),
          color('formInputBackgroundColor', 'Box background', '#1a1a1a'),
          color('formInputTextColor', 'Box text', '#ffffff'),
          color('formInputBorderColor', 'Box border', '#444444'),
          color('formInputFocusColor', 'Selected box border', '#ca0806'),
          color('formInputPlaceholderColor', 'Empty box text', '#999999'),
          color('formButtonBackgroundColor', 'Button', '#ca0806'),
          color('formButtonTextColor', 'Button text', '#ffffff'),
        ],
      },
    ],
  },
];
